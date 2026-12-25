@echo off
rem Shared queue for several staff PCs, without installing. Needs Python.
rem The other PCs open the address shown below in Chrome.
cd /d "%~dp0"
start "" http://localhost:8080/
python server.py --shared
pause
