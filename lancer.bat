@echo off
cd /d "%~dp0"
title Life Unlimited
where node >nul 2>nul
if errorlevel 1 (
  echo Il manque Node.js. Installe la version LTS depuis https://nodejs.org puis relance ce fichier.
  pause
  exit /b 1
)
if not exist node_modules (
  echo Premiere installation, il faut Internet...
  call npm install
  if errorlevel 1 (
    echo L'installation a echoue. Copie le message ci-dessus.
    pause
    exit /b 1
  )
)
echo Le jeu s'ouvre dans ton navigateur. Laisse cette fenetre ouverte pendant que tu joues.
call npm run dev
pause
