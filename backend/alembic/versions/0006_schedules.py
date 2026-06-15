"""add schedules table

Revision ID: 0006
Revises: 0005
Create Date: 2026-06-14

"""
from alembic import op
import sqlalchemy as sa

revision = '0006'
down_revision = '0005'
branch_labels = None
depends_on = None


def upgrade():
    op.create_table(
        "schedules",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("project_id", sa.Integer(), sa.ForeignKey("projects.id", ondelete="CASCADE"), nullable=False),
        sa.Column("suite_id", sa.Integer(), sa.ForeignKey("test_suites.id", ondelete="SET NULL"), nullable=True),
        sa.Column("marker", sa.String(100), nullable=True),
        sa.Column("label", sa.String(255), nullable=True),
        sa.Column("cron", sa.String(100), nullable=False),
        sa.Column("enabled", sa.Boolean(), nullable=False, server_default=sa.text("true")),
        sa.Column("environment", sa.String(255), nullable=True),
        sa.Column("triggered_by", sa.String(255), nullable=True, server_default=sa.text("'scheduler'")),
        sa.Column("last_run_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now()),
    )


def downgrade():
    op.drop_table("schedules")
