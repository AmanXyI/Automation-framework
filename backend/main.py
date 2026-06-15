# QA Insight backend — entry point
from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from routers import projects, test_suites, test_cases, executions, dashboard, ws, locators, schedules
from services import scheduler as sched_service


@asynccontextmanager
async def lifespan(app: FastAPI):
    from database import SessionLocal
    from models.schedule import Schedule

    sched_service.scheduler.start()

    db = SessionLocal()
    try:
        active = db.query(Schedule).filter(Schedule.enabled == True).all()
        for s in active:
            sched_service.add_job(s)
    finally:
        db.close()

    yield

    sched_service.scheduler.shutdown(wait=False)


app = FastAPI(title="QA Insight", version="1.0.0", lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://localhost:3000"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(projects.router)
app.include_router(test_suites.router)
app.include_router(test_cases.router)
app.include_router(executions.router)
app.include_router(dashboard.router)
app.include_router(ws.router)
app.include_router(locators.router)
app.include_router(schedules.router)


@app.get("/health")
def health():
    return {"status": "ok"}
