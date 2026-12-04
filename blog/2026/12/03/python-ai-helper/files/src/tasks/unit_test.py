"""Task for generating and executing unit tests."""

import logging
import os
import subprocess
import tempfile
from pathlib import Path

from core.llm import OllamaClient


class UnitTestTask:
    """Handles unit test generation and validation."""

    def __init__(self, llm: OllamaClient):
        self.llm = llm
        self.log = logging.getLogger("AI-Agent")

    def run(self, file_path: Path, code: str, run_tests: bool = False, force: bool = False) -> bool:
        test_dir = file_path.parent / "tests"
        test_dir.mkdir(exist_ok=True)
        test_path = test_dir / f"test_{file_path.name}"

        # Idempotency Check
        if test_path.exists() and not force:
            self.log.info(f"↷ Skipping test generation: {test_path.name} already exists. Use --force to overwrite.")
            return False

        prompt = (
            f"Generate a pytest file for the following code. "
            f"Import using 'from {file_path.stem} import *'. "
            f"Prefer real objects and pytest fixtures (tmp_path, monkeypatch) over unittest.mock.\n\n{code}"
        )
        test_code = self.llm.call(prompt, "Output ONLY raw Python code.")

        if test_code:
            self.log.debug(f"✓ Generated unit test code ({len(test_code)} bytes).")
            test_path.write_text(test_code, encoding="utf-8")

            subprocess.run(["ruff", "format", str(test_path)], capture_output=True)
            subprocess.run(["ruff", "check", "--fix", str(test_path)], capture_output=True)

            if run_tests:
                self.log.debug(f"Executing Pytest for {test_path.name}...")

                env = os.environ.copy()
                env["PYTHONPATH"] = f"{file_path.parent}:{env.get('PYTHONPATH', '')}"
                env["PYTHONDONTWRITEBYTECODE"] = "1"

                # Generated tests often write files relative to the current directory.
                # The container is read-only (/app included), so run pytest from a
                # throw-away folder on the /tmp tmpfs instead.
                with tempfile.TemporaryDirectory() as work_dir:
                    res = subprocess.run(
                        ["pytest", "-v", "--tb=short", "-p", "no:cacheprovider", str(test_path)],
                        capture_output=True,
                        text=True,
                        env=env,
                        cwd=work_dir,
                    )

                if res.returncode == 0:
                    # Last line of pytest's output, e.g. "5 passed in 0.02s".
                    summary = res.stdout.strip().splitlines()[-1].strip("= ")
                    self.log.info(f"✓ Tests PASSED for {file_path.name} ({summary})")
                    self.log.debug(f"Pytest Output:\n{res.stdout.strip()}")
                else:
                    self.log.error(f"✗ Tests FAILED for {file_path.name}")
                    self.log.error(f"Pytest Output:\n{res.stdout.strip()}\n{res.stderr.strip()}")
                    return False

            return True

        return False
