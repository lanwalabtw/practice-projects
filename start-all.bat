@echo off
chcp 65001 >nul
setlocal
set "ROOT=%~dp0"
if "%ROOT:~-1%"=="\" set "ROOT=%ROOT:~0,-1%"

echo ============================================================
echo   Запуск всех проектов из %ROOT%
echo ============================================================
echo.

echo [1/6] RoastAndCraftStore (Интернет-магазин)  -^> http://localhost:5150
if exist "%ROOT%\RoastAndCraftStore\bin\Debug\net8.0\RoastAndCraftStore.dll" (
  start "Project - RoastAndCraftStore (5150)" cmd /k "cd /d "%ROOT%\RoastAndCraftStore" && set "ASPNETCORE_ENVIRONMENT=Development" && dotnet bin\Debug\net8.0\RoastAndCraftStore.dll --urls http://localhost:5150"
) else (
  start "Project - RoastAndCraftStore (5150)" cmd /k "cd /d "%ROOT%\RoastAndCraftStore" && set "ASPNETCORE_ENVIRONMENT=Development" && dotnet run --no-launch-profile --urls http://localhost:5150"
)

echo [2/6] ClipWave (Видеохостинг)                 -^> http://localhost:3001
start "Project - ClipWave (3001)" cmd /k "cd /d "%ROOT%\videohost-service" && node server.js"

echo [3/6] КомфортОтдых (БД и REST API)            -^> http://localhost:3002
start "Project - ComfortOtdyh (3002)" cmd /k "cd /d "%ROOT%\comfort-otdyh-api" && node server.js"

echo [4/6] DayPulse (Мобильное приложение React)   -^> http://localhost:5173
start "Project - DayPulse React (5173)" cmd /k "cd /d "%ROOT%\mobile-app-react" && npm run dev"

echo [5/6] StudioKiss (Фотостудия WP-превью)       -^> http://localhost:3003/preview/
start "Project - StudioKiss (3003)" cmd /k "cd /d "%ROOT%\studiokiss-wp-theme" && python -m http.server 3003 --bind 127.0.0.1"

echo [6/6] NEON ORBIT (Веб-игра)                   -^> http://localhost:3004/
start "Project - NeonOrbit Game (3004)" cmd /k "cd /d "%ROOT%\web-game" && python -m http.server 3004 --bind 127.0.0.1"

echo.
echo Ожидание запуска серверов (4 сек)...
timeout /t 4 /nobreak >nul

echo Открываю все сайты в браузере...
start "" "http://localhost:5150"
start "" "http://localhost:3001"
start "" "http://localhost:3002"
start "" "http://localhost:5173"
start "" "http://localhost:3003/preview/"
start "" "http://localhost:3004/"

echo.
echo ============================================================
echo   ВСЕ ПРОЕКТЫ ЗАПУЩЕНЫ!
echo ============================================================
echo   1. Магазин RoastAndCraftStore : http://localhost:5150
echo   2. Видеохостинг ClipWave      : http://localhost:3001
echo      (админ: admin@clipwave.local / admin123)
echo      (юзер : user@clipwave.local  / user123)
echo   3. Турфирма КомфортОтдых API  : http://localhost:3002
echo   4. Мобильное React DayPulse   : http://localhost:5173
echo   5. Фотостудия StudioKiss      : http://localhost:3003/preview/
echo   6. Веб-игра NEON ORBIT        : http://localhost:3004/
echo.
echo   Чтобы остановить всё сразу — запустите stop-all.bat
echo ============================================================
echo.
pause
