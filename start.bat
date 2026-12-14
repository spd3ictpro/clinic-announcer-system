@echo off
rem Starts the Clinic Calling System with the Yasmin and Osman Malay voice helper.
cd /d "%~dp0"
start "" http://127.0.0.1:8080/
python server.py
