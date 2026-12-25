@echo off
rem For testing the shared queue without installing. Needs Python.
rem For a clinic, use deploy\install.bat and choose 2.
rem The other PCs open the address shown below in Chrome.
cd /d "%~dp0"
start "" http://localhost:8080/
python server.py --shared
pause
