@echo off
chcp 65001 >nul
echo Останавливаю все серверы проектов...

taskkill /FI "WINDOWTITLE eq Project - RoastAndCraftStore (5150)*" /T /F >nul 2>&1
taskkill /FI "WINDOWTITLE eq Project - ClipWave (3001)*" /T /F >nul 2>&1
taskkill /FI "WINDOWTITLE eq Project - ComfortOtdyh (3002)*" /T /F >nul 2>&1
taskkill /FI "WINDOWTITLE eq Project - DayPulse React (5173)*" /T /F >nul 2>&1
taskkill /FI "WINDOWTITLE eq Project - StudioKiss (3003)*" /T /F >nul 2>&1
taskkill /FI "WINDOWTITLE eq Project - NeonOrbit Game (3004)*" /T /F >nul 2>&1

echo Готово! Все окна серверов закрыты.
timeout /t 2 /nobreak >nul
