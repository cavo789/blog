
import pytest
from helper import *


@pytest.fixture
def tmp_file(tmp_path):
    file_path = tmp_path / "test.txt"
    write_text_content(file_path, "test content")
    return file_path


def test_read_text_content(tmp_file):
    content = read_text_content(tmp_file)
    assert content == "test content"


def test_write_text_content(tmp_path):
    file_path = tmp_path / "new_test.txt"
    write_text_content(file_path, "new content")
    assert read_text_content(file_path) == "new content"


def test_get_file_info(tmp_file):
    info = get_file_info(tmp_file)
    assert isinstance(info["size_bytes"], int)
    assert isinstance(info["modified_at"], float)


def test_list_files_by_extension(tmp_path):
    (tmp_path / "test.txt").touch()
    (tmp_path / "test2.txt").touch()
    (tmp_path / "test3.md").touch()
    files = list_files_by_extension(tmp_path, "txt")
    assert len(files) == 2
    assert all(file.suffix == ".txt" for file in files)


def test_safe_delete(tmp_file):
    assert safe_delete(tmp_file)
    assert not tmp_file.exists()
