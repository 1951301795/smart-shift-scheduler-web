@echo off
chcp 65001 >nul 2>&1
cd /d "%~dp0"

echo.
echo ========================================
echo   登录 Expo 账号
echo ========================================
echo.
echo 邮箱: 1951301795@qq.com
echo 密码: tiankong
echo.

eas login
set LOGIN_RESULT=%errorlevel%

echo.
echo ========================================
if %LOGIN_RESULT% equ 0 (
    echo [成功] 登录完成！
    echo 现在可以运行"第二步_构建.bat"来打包 APK
) else (
    echo [错误] 登录失败
    echo 请检查网络连接和账号信息
)
echo ========================================
echo.
pause
exit /b %LOGIN_RESULT%
