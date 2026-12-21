@echo off
setlocal
cd /d "%~dp0"

set "VENV_PY=%~dp0.venv\Scripts\python.exe"

if not exist "%VENV_PY%" (
    where py >nul 2>nul
    if not errorlevel 1 (
        py -3 -m venv "%~dp0.venv"
    ) else (
        where python >nul 2>nul
        if errorlevel 1 goto no_python
        python -m venv "%~dp0.venv"
    )
    if errorlevel 1 goto setup_failed
)

"%VENV_PY%" -c "import mss, requests, pyperclip, pynput" >nul 2>nul
if errorlevel 1 (
    echo Installing screenshot helper dependencies...
    "%VENV_PY%" -m pip install -r "%~dp0requirements.txt"
    if errorlevel 1 goto setup_failed
)

"%VENV_PY%" "%~dp0python\screenshot_taker.py" %*
set "EXIT_CODE=%ERRORLEVEL%"
pause
exit /b %EXIT_CODE%

:no_python
echo Python 3 is required. Install Python 3 and try again.
pause
exit /b 1

:setup_failed
echo Setup failed. Check your Python installation and internet connection.
pause
exit /b 1
