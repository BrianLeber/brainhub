#!/usr/bin/env python3
"""
BrainHub System Admin Agent

Direct-DB agent for maintenance tasks: rebuilding embeddings, stats, cleanup.
Run: python admin-agent/agent.py [command]

Commands:
  rebuild-embeddings [--all]   Recompute missing (or all) embeddings
  stats                        Print node/link counts by type and project
  orphan-check                 Find nodes with no project and no links
  shell                        Drop into an interactive psql shell
"""
import argparse
import os
import sys
import psycopg2
from psycopg2.extras import RealDictCursor

DB_URL = os.getenv(
    "DATABASE_URL_SYNC",
    "postgresql://brainhub:brainhub_dev@postgres:5432/brainhub"
)


def conn():
    return psycopg2.connect(DB_URL, cursor_factory=RealDictCursor)


# ─── Commands ─────────────────────────────────────────────────────────────────

def cmd_stats():
    with conn() as c, c.cursor() as cur:
        cur.execute("SELECT type, COUNT(*) AS cnt FROM nodes GROUP BY type ORDER BY cnt DESC")
        print("\n── Node counts by type ──")
        for row in cur.fetchall():
            print(f"  {row['type']:<12} {row['cnt']}")

        cur.execute("""
            SELECT p.name, COUNT(n.id) AS cnt
            FROM projects p
            LEFT JOIN nodes n ON n.project_id = p.id
            GROUP BY p.name ORDER BY cnt DESC
        """)
        print("\n── Nodes per project ──")
        for row in cur.fetchall():
            print(f"  {row['name']:<30} {row['cnt']}")

        cur.execute("SELECT COUNT(*) AS cnt FROM node_links")
        print(f"\n── Total explicit links: {cur.fetchone()['cnt']} ──")

        cur.execute("SELECT COUNT(*) AS cnt FROM node_embeddings WHERE embedding IS NOT NULL")
        print(f"── Embedded nodes:      {cur.fetchone()['cnt']} ──\n")


def cmd_rebuild_embeddings(force_all: bool = False):
    # Support both: running inside container (/app is the backend root) and locally
    _backend = os.path.join(os.path.dirname(__file__), "..", "backend")
    if os.path.isdir(_backend):
        sys.path.insert(0, _backend)
    sys.path.insert(0, "/app")
    from app.services.embeddings import embed_text, node_text

    with conn() as c, c.cursor() as cur:
        if force_all:
            cur.execute("SELECT id, title, content FROM nodes")
        else:
            cur.execute("""
                SELECT n.id, n.title, n.content FROM nodes n
                LEFT JOIN node_embeddings ne ON ne.node_id = n.id
                WHERE ne.node_id IS NULL OR ne.embedding IS NULL
            """)
        rows = cur.fetchall()
        print(f"Rebuilding embeddings for {len(rows)} nodes...")

        for i, row in enumerate(rows, 1):
            text = node_text(row["title"], row["content"])
            if not text.strip():
                continue
            vec = embed_text(text)
            vec_str = "[" + ",".join(str(x) for x in vec) + "]"
            cur.execute("""
                INSERT INTO node_embeddings (node_id, embedding, model)
                VALUES (%s, %s::vector, 'all-MiniLM-L6-v2')
                ON CONFLICT (node_id) DO UPDATE SET embedding = EXCLUDED.embedding, updated_at = NOW()
            """, (str(row["id"]), vec_str))
            if i % 10 == 0:
                c.commit()
                print(f"  {i}/{len(rows)}")
        c.commit()
        print("Done.")


def cmd_orphan_check():
    with conn() as c, c.cursor() as cur:
        cur.execute("""
            SELECT n.id, n.type, n.title, n.created_at
            FROM nodes n
            LEFT JOIN node_links l1 ON l1.source_id = n.id
            LEFT JOIN node_links l2 ON l2.target_id = n.id
            WHERE n.project_id IS NULL AND l1.id IS NULL AND l2.id IS NULL
            ORDER BY n.created_at
        """)
        rows = cur.fetchall()
        if not rows:
            print("No orphan nodes found.")
            return
        print(f"\n── {len(rows)} orphan node(s) ──")
        for row in rows:
            print(f"  [{row['type']}] {row['title'][:60]}  ({row['id']})")


def cmd_shell():
    os.execvp("psql", ["psql", DB_URL])


# ─── CLI ──────────────────────────────────────────────────────────────────────

def main():
    parser = argparse.ArgumentParser(description="BrainHub Admin Agent")
    sub = parser.add_subparsers(dest="cmd")

    sub.add_parser("stats")
    sub.add_parser("orphan-check")
    sub.add_parser("shell")

    p_emb = sub.add_parser("rebuild-embeddings")
    p_emb.add_argument("--all", action="store_true", dest="force_all")

    args = parser.parse_args()
    if args.cmd == "stats":
        cmd_stats()
    elif args.cmd == "rebuild-embeddings":
        cmd_rebuild_embeddings(getattr(args, "force_all", False))
    elif args.cmd == "orphan-check":
        cmd_orphan_check()
    elif args.cmd == "shell":
        cmd_shell()
    else:
        parser.print_help()


if __name__ == "__main__":
    main()
