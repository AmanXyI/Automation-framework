import logging
from apscheduler.schedulers.asyncio import AsyncIOScheduler
from apscheduler.triggers.cron import CronTrigger

logger = logging.getLogger(__name__)

scheduler = AsyncIOScheduler(timezone="UTC")


async def _fire_schedule(schedule_id: int) -> None:
    from database import SessionLocal
    from models.schedule import Schedule
    from models.execution import Execution, ExecutionStatus
    from models.test_case import TestCase
    from models.test_suite import TestSuite
    from services.test_runner import run_execution
    from sqlalchemy import any_
    from datetime import datetime, timezone

    db = SessionLocal()
    try:
        schedule = db.get(Schedule, schedule_id)
        if not schedule or not schedule.enabled:
            return

        schedule.last_run_at = datetime.now(timezone.utc)
        db.commit()

        if schedule.suite_id:
            test_cases = db.query(TestCase).filter(TestCase.suite_id == schedule.suite_id).all()
            if not test_cases:
                return
            execution = Execution(
                suite_id=schedule.suite_id,
                project_id=schedule.project_id,
                environment=schedule.environment,
                triggered_by=schedule.triggered_by or "scheduler",
                status=ExecutionStatus.queued,
                total_tests=len(test_cases),
            )
        elif schedule.marker:
            test_cases = (
                db.query(TestCase)
                .join(TestSuite, TestCase.suite_id == TestSuite.id)
                .filter(
                    TestSuite.project_id == schedule.project_id,
                    schedule.marker == any_(TestCase.tags),
                )
                .all()
            )
            if not test_cases:
                logger.info("Schedule %d: no test cases found for marker '%s'", schedule_id, schedule.marker)
                return
            execution = Execution(
                suite_id=None,
                project_id=schedule.project_id,
                marker=schedule.marker,
                environment=schedule.environment,
                triggered_by=schedule.triggered_by or "scheduler",
                status=ExecutionStatus.queued,
                total_tests=len(test_cases),
            )
        else:
            return

        db.add(execution)
        db.commit()
        db.refresh(execution)

        await run_execution(execution.id, [tc.id for tc in test_cases], db)

    except Exception:
        logger.exception("Schedule %d execution failed", schedule_id)
    finally:
        db.close()


def add_job(schedule) -> None:
    try:
        scheduler.add_job(
            _fire_schedule,
            trigger=CronTrigger.from_crontab(schedule.cron, timezone="UTC"),
            id=f"schedule_{schedule.id}",
            args=[schedule.id],
            replace_existing=True,
        )
    except Exception:
        logger.warning("Failed to register scheduler job for schedule %d", schedule.id, exc_info=True)


def remove_job(schedule_id: int) -> None:
    try:
        scheduler.remove_job(f"schedule_{schedule_id}")
    except Exception:
        pass


def get_next_run(schedule_id: int):
    try:
        job = scheduler.get_job(f"schedule_{schedule_id}")
        return job.next_run_time if job else None
    except Exception:
        return None
