@echo off
chcp 65001 >nul
title 叠号机器人 - APK自动构建

:MENU
cls
echo ============================================
echo      叠号追号机器人 - APK自动构建工具
echo ============================================
echo.
echo  请确保电脑已安装Git: https://git-scm.com/download/win
echo.
echo  1. 安装GitHub CLI (首次需运行)
echo  2. 登录GitHub
echo  3. 创建仓库并推送代码
echo  4. 触发GitHub Actions构建
echo  5. 下载APK
echo  6. 退出
echo.
echo ============================================
set /p opt="请输入选项 [1-6]: "

if "%opt%"=="1" goto INSTALL_GH
if "%opt%"=="2" goto LOGIN
if "%opt%"=="3" goto PUSH
if "%opt%"=="4" goto BUILD
if "%opt%"=="5" goto DOWNLOAD
if "%opt%"=="6" exit

:INSTALL_GH
cls
echo 正在安装GitHub CLI...
echo.
echo 方法1: 用winget安装 (推荐)
winget install --id GitHub.cli 2>nul
if %errorlevel% neq 0 (
    echo winget不可用,请手动下载安装:
    echo https://github.com/cli/cli/releases/latest
)
pause
goto MENU

:LOGIN
cls
echo 登录GitHub...
echo 浏览器会打开,登录你的GitHub账号后回到这里
echo.
gh auth login
pause
goto MENU

:PUSH
cls
echo 正在创建GitHub仓库并推送代码...
echo.
cd /d "%~dp0"

:: 解压LotteryBotApp.zip到临时目录
set TMP_DIR=%TEMP%\LotteryBotApp_%RANDOM%
mkdir "%TMP_DIR%" 2>nul
powershell -Command "Expand-Archive -Path '%~dp0LotteryBotApp.zip' -DestinationPath '%TMP_DIR%' -Force" 2>nul
cd /d "%TMP_DIR%\LotteryBotApp"

:: 初始化git并推送
git init
git add .
git commit -m "初始提交: 叠号追号机器人"
git branch -M main
gh repo create LotteryBotApp --public --push --source=. --remote=origin

echo.
echo 仓库创建完成!
echo 访问: https://github.com/%%USERNAME%%/LotteryBotApp/actions
echo.
pause
goto MENU

:BUILD
cls
echo 触发GitHub Actions构建...
echo.
gh workflow run build_apk --repo LotteryBotApp
echo.
echo 构建已触发! 等待5-8分钟...
echo 查看进度: gh run list --repo LotteryBotApp
echo.
pause
goto MENU

:DOWNLOAD
cls
echo 下载构建好的APK...
echo.
set APK_DIR=%USERPROFILE%\Desktop\lottery_bot
mkdir "%APK_DIR%" 2>nul
gh run download --name LotteryBotApp --dir "%APK_DIR%" --repo LotteryBotApp 2>nul
if exist "%APK_DIR%\*.apk" (
    echo APK已下载到: %APK_DIR%
    echo 用微信/QQ发到手机上安装即可
    start "" "%APK_DIR%"
) else (
    echo APK未就绪,请先运行选项4触发构建
    echo 构建完成后再次运行此选项
)
pause
goto MENU
