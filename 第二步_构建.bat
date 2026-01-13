@echo off
chcp 65001 >nul 2>&1
cd /d "%~dp0"

echo.
echo ========================================
echo   构建 Android APK
echo ========================================
echo.
echo 构建类型: 生产版 (production)
echo 提示: 构建需要 10-20 分钟，请保持网络连接
echo.

eas build --platform android --profile production
set BUILD_RESULT=%errorlevel%

echo.
echo ========================================
if %BUILD_RESULT% equ 0 (
    echo [成功] 构建完成！
    echo 请查看上方的下载链接
) else (
    echo [错误] 构建失败
    echo 请查看上方的错误信息
)
echo ========================================
echo.
pause
exit /b %BUILD_RESULT%
