"""add screenshot_base64 to test_results

Revision ID: 0003
Revises: 0002
Create Date: 2026-06-14

"""
from alembic import op
import sqlalchemy as sa

revision = '0003'
down_revision = '0002'
branch_labels = None
depends_on = None


def upgrade():
    op.add_column('test_results', sa.Column('screenshot_base64', sa.Text(), nullable=True))


def downgrade():
    op.drop_column('test_results', 'screenshot_base64')
