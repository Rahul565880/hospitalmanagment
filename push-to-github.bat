@echo off
cd /d "%~dp0"

echo Initializing git...
git init

echo Adding all files...
git add .

echo Committing...
git commit -m "Initial commit: Advanced Hospital Management System with Admin, Doctor, and Patient dashboards"

echo Setting branch to main...
git branch -M main

echo Adding remote origin...
git remote remove origin 2>nul
git remote add origin https://github.com/Rahul565880/hospitalmanagment.git

echo Pushing to GitHub...
git push -u origin main

echo Done!
pause
