"""add page_name to locators and unique constraint on project_id+name

Revision ID: 0005
Revises: 0004
Create Date: 2026-06-14

"""
from alembic import op
import sqlalchemy as sa

revision = '0005'
down_revision = '0004'
branch_labels = None
depends_on = None


def upgrade():
    op.add_column('locators', sa.Column('page_name', sa.String(255), nullable=True))

    # De-duplicate existing locators before adding unique constraint.
    # Keep the lowest id; rename others by appending -2, -3, etc.
    conn = op.get_bind()
    rows = conn.execute(sa.text(
        "SELECT id, project_id, name FROM locators ORDER BY project_id, name, id"
    )).fetchall()

    seen = {}
    for row in rows:
        key = (row.project_id, row.name)
        if key not in seen:
            seen[key] = 1
        else:
            seen[key] += 1
            new_name = f"{row.name}-{seen[key]}"
            conn.execute(sa.text("UPDATE locators SET name = :n WHERE id = :i"), {"n": new_name, "i": row.id})

    op.create_unique_constraint('uq_locator_project_name', 'locators', ['project_id', 'name'])


def downgrade():
    op.drop_constraint('uq_locator_project_name', 'locators', type_='unique')
    op.drop_column('locators', 'page_name')
