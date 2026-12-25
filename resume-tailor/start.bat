@echo off
chcp 65001 >nul
title JD 简历定制工作台 (ResuCraft)
cd /d "%~dp0"
echo 正在启动本地简历定制工具...
start "" http://127.0.0.1:3890
node server.js
pause
