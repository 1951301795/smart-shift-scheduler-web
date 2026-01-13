// Web 端修复工具

import { Platform } from 'react-native';

export const applyWebFixes = () => {
  if (Platform.OS !== 'web' || typeof document === 'undefined') return;

  try {
    // 应用移动端模拟样式
    const applyMobileStyles = () => {
      try {
        // 创建移动端模拟的CSS样式
        const style = document.createElement('style');
        style.textContent = `
          /* 移动端模拟样式 */
          body {
            margin: 0;
            padding: 0;
            overflow-x: hidden;
            background-color: #000000;
          }
          
          /* 限制应用宽度，模拟手机屏幕 */
          #root {
            max-width: 414px !important;
            margin: 0 auto !important;
            min-height: 100vh;
            box-shadow: 0 0 20px rgba(0, 0, 0, 0.3);
            background-color: #000000;
            position: relative;
          }
          
          /* 模拟手机状态栏 */
          #root::before {
            content: '';
            position: fixed;
            top: 0;
            left: 50%;
            transform: translateX(-50%);
            width: 414px;
            height: 44px;
            background-color: #000000;
            z-index: 9999;
            border-bottom: 1px solid #333;
          }
          
          /* 调整内容区域，避免被状态栏遮挡 */
          #root > div {
            padding-top: 44px;
          }
          
          /* 确保滚动条样式 */
          ::-webkit-scrollbar {
            width: 0px;
            background: transparent;
          }
          
          /* 移动端触摸样式 */
          * {
            -webkit-tap-highlight-color: transparent;
            -webkit-touch-callout: none;
            -webkit-user-select: none;
            user-select: none;
          }
          
          /* 输入框例外，允许选择文本 */
          input, textarea {
            -webkit-user-select: text !important;
            user-select: text !important;
          }
          
          /* 模拟移动端字体渲染 */
          * {
            -webkit-font-smoothing: antialiased;
            -moz-osx-font-smoothing: grayscale;
          }
        `;
        document.head.appendChild(style);
      } catch (error) {
        console.warn('WebFix: Error applying mobile styles', error);
      }
    };

    // 修复输入框无法输入的问题
    const fixInputs = () => {
      try {
        const inputs = document.querySelectorAll('input, textarea');
        inputs.forEach((input) => {
          const element = input as HTMLElement;
          element.style.userSelect = 'text';
          element.style.webkitUserSelect = 'text';
          element.style.pointerEvents = 'auto';
        });
      } catch (error) {
        console.warn('WebFix: Error fixing inputs', error);
      }
    };

    // 修复按钮点击问题
    const fixButtons = () => {
      try {
        const buttons = document.querySelectorAll('button, [role="button"]');
        buttons.forEach((button) => {
          const element = button as HTMLElement;
          element.style.pointerEvents = 'auto';
          element.style.cursor = 'pointer';
        });
      } catch (error) {
        console.warn('WebFix: Error fixing buttons', error);
      }
    };

    // 修复 TouchableOpacity 点击问题
    const fixTouchables = () => {
      try {
        const touchables = document.querySelectorAll('[class*="Touchable"]');
        touchables.forEach((touchable) => {
          const element = touchable as HTMLElement;
          element.style.cursor = 'pointer';
          element.style.pointerEvents = 'auto';
        });
      } catch (error) {
        console.warn('WebFix: Error fixing touchables', error);
      }
    };

    // 等待 DOM 加载完成
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', () => {
        applyMobileStyles();
        fixInputs();
        fixButtons();
        fixTouchables();
      });
    } else {
      applyMobileStyles();
      fixInputs();
      fixButtons();
      fixTouchables();
    }

    // 监听 DOM 变化，动态修复新添加的元素
    if (typeof MutationObserver !== 'undefined') {
      const observer = new MutationObserver(() => {
        fixInputs();
        fixButtons();
        fixTouchables();
      });

      if (document.body) {
        observer.observe(document.body, {
          childList: true,
          subtree: true,
        });
      }
    }
  } catch (error) {
    console.error('WebFix: Error applying fixes', error);
  }
};

