"""make suite_id nullable and add marker to executions

Revision ID: 0004
Revises: 0003
Create Date: 2026-06-14

"""
from alembic import op
import sqlalchemy as sa

revision = '0004'
down_revision = '0003'
branch_labels = None
depends_on = None


def upgrade():
    op.alter_column('executions', 'suite_id', nullable=True)
    op.add_column('executions', sa.Column('marker', sa.String(100), nullable=True))


def downgrade():
    op.drop_column('executions', 'marker')
    op.alter_column('executions', 'suite_id', nullable=False)
