"""
Seed script — creates sample project, suites, test cases, and executions.
Run from the backend directory:  python seed.py
"""

import sys
import os
from datetime import datetime, timezone, timedelta
import random

sys.path.insert(0, os.path.dirname(__file__))

from database import SessionLocal
from models.project import Project
from models.test_suite import TestSuite, SuiteType
from models.test_case import TestCase, TestMode
from models.execution import Execution, ExecutionStatus
from models.test_result import TestResult, ResultStatus
from services.dsl_parser import parse_dsl_to_pytest


WEB_DSL_1 = """\
Open browser and go to "https://demo.playwright.dev/todomvc"
Assert page title is "React • TodoMVC"
Type "Buy groceries" in field "What needs to be done?"
Press key "Enter"
Assert page contains "Buy groceries"
Take screenshot
"""

WEB_DSL_2 = """\
Open browser and go to "https://demo.playwright.dev/todomvc"
Type "Walk the dog" in field "What needs to be done?"
Press key "Enter"
Click on button "Walk the dog"
Assert element ".completed" is visible
"""

WEB_DSL_3 = """\
Open browser and go to "https://demo.playwright.dev/todomvc"
Scroll to bottom
Assert url contains "todomvc"
"""

API_DSL_1 = """\
Send GET request to "/products"
Assert status code is 200
Assert response is not empty
"""

API_DSL_2 = """\
Send POST request to "/cart" with body '{"product_id": 1, "qty": 2}'
Assert status code is 201
Assert response contains "id"
"""

API_DSL_3 = """\
Set header "Authorization" to "Bearer test-token"
Send GET request to "/profile"
Assert status code is 200
Assert response field "status" equals "active"
Assert response time is less than 2000ms
"""


def seed():
    db = SessionLocal()
    try:
        project = Project(
            name="E-Commerce App",
            description="End-to-end tests for the e-commerce platform",
            base_url="https://demo.playwright.dev/todomvc",
            api_base_url="https://fakestoreapi.com",
        )
        db.add(project)
        db.flush()

        web_suite = TestSuite(
            project_id=project.id,
            name="Login Tests (Web)",
            description="Playwright tests for the TodoMVC UI",
            suite_type=SuiteType.web,
        )
        api_suite = TestSuite(
            project_id=project.id,
            name="Product API Tests (API)",
            description="REST API tests for the product and cart endpoints",
            suite_type=SuiteType.api,
        )
        db.add_all([web_suite, api_suite])
        db.flush()

        # Web test cases
        web_cases = []
        for name, dsl in [
            ("Add Todo Item", WEB_DSL_1),
            ("Complete Todo Item", WEB_DSL_2),
            ("Scroll and Verify URL", WEB_DSL_3),
        ]:
            try:
                code = parse_dsl_to_pytest(dsl, name, "web", project.base_url or "")
            except ValueError:
                code = ""
            tc = TestCase(
                suite_id=web_suite.id,
                name=name,
                dsl_content=dsl,
                generated_code=code,
                mode=TestMode.dsl,
                tags=["smoke", "ui"],
            )
            db.add(tc)
            web_cases.append(tc)

        # API test cases
        api_cases = []
        for name, dsl in [
            ("Get Products", API_DSL_1),
            ("Add to Cart", API_DSL_2),
            ("Get User Profile", API_DSL_3),
        ]:
            try:
                code = parse_dsl_to_pytest(dsl, name, "api", project.api_base_url or "")
            except ValueError:
                code = ""
            tc = TestCase(
                suite_id=api_suite.id,
                name=name,
                dsl_content=dsl,
                generated_code=code,
                mode=TestMode.dsl,
                tags=["api", "regression"],
            )
            db.add(tc)
            api_cases.append(tc)

        db.flush()

        now = datetime.now(timezone.utc)

        # Execution 1 — mostly passed
        exec1 = Execution(
            suite_id=web_suite.id,
            project_id=project.id,
            status=ExecutionStatus.passed,
            triggered_by="ci-pipeline",
            environment="QA",
            started_at=now - timedelta(days=3, hours=2),
            completed_at=now - timedelta(days=3, hours=1, minutes=55),
            duration_seconds=300.0,
            total_tests=3,
            passed_count=3,
            failed_count=0,
            skipped_count=0,
            pass_rate=100.0,
        )
        db.add(exec1)
        db.flush()

        for tc in web_cases:
            db.add(TestResult(
                execution_id=exec1.id,
                test_case_id=tc.id,
                status=ResultStatus.passed,
                duration_seconds=round(random.uniform(1.5, 8.0), 2),
            ))

        # Execution 2 — partial failure
        exec2 = Execution(
            suite_id=api_suite.id,
            project_id=project.id,
            status=ExecutionStatus.partial,
            triggered_by="manual",
            environment="Staging",
            started_at=now - timedelta(days=1, hours=3),
            completed_at=now - timedelta(days=1, hours=2, minutes=58),
            duration_seconds=120.0,
            total_tests=3,
            passed_count=2,
            failed_count=1,
            skipped_count=0,
            pass_rate=66.67,
        )
        db.add(exec2)
        db.flush()

        statuses = [ResultStatus.passed, ResultStatus.passed, ResultStatus.failed]
        for tc, status in zip(api_cases, statuses):
            db.add(TestResult(
                execution_id=exec2.id,
                test_case_id=tc.id,
                status=status,
                duration_seconds=round(random.uniform(0.5, 3.0), 2),
                error_message='AssertionError: assert response.json()["status"] == "active"' if status == ResultStatus.failed else None,
                failure_reason="Assertion failed" if status == ResultStatus.failed else None,
            ))

        db.commit()
        print("Seed data created successfully.")
        print(f"  Project: {project.name} (id={project.id})")
        print(f"  Suites: {web_suite.name}, {api_suite.name}")
        print(f"  Test cases: {len(web_cases) + len(api_cases)}")
        print(f"  Executions: 2")

    except Exception as e:
        db.rollback()
        print(f"Seed failed: {e}")
        raise
    finally:
        db.close()


if __name__ == "__main__":
    seed()
