# -*- coding: utf-8 -*-
"""屏幕坐标配置向导 - 运行前需先执行此脚本配置坐标"""
import sys, json, os
try:
    import pyautogui
except ImportError:
    print("请先安装 pyautogui: pip install pyautogui pillow")
    sys.exit(1)

BASE = os.path.dirname(__file__)
CONFIG_FILE = os.path.join(BASE, 'bot_config.json')

def ask_coords(prompt):
    print(f'\n{prompt}')
    print("将鼠标移到目标位置，按回车确认...")
    input()
    x, y = pyautogui.position()
    print(f'    坐标: ({x}, {y})')
    return x, y

def draw_rect(p1, p2):
    x1, y1 = p1; x2, y2 = p2
    return {'x': min(x1,x2), 'y': min(y1,y2), 'w': abs(x2-x1), 'h': abs(y2-y1)}

def main():
    print("=" * 40)
    print("  叠号追号机器人 - 坐标配置向导")
    print("=" * 40)
    print()
    print("第一步: 选择平台 (pc/android)")
    mode = input("平台 (默认pc): ").strip() or "pc"
    cfg = {}

    if mode == 'pc':
        pc = {}
        print()
        print("第二步: 框选开奖号码显示区域")
        print("  将鼠标移到区域左上角，按回车")
        p1 = ask_coords('左上角')
        print("  将鼠标移到区域右下角，按回车")
        p2 = ask_coords('右下角')
        pc['region_lottery'] = draw_rect(p1, p2)
        print(f'    区域: {pc["region_lottery"]}')
        print()
        print("第三步: 配置数字按钮位置 (0-9)")
        pc['btn_digit_positions'] = {}
        for d in range(10):
            x, y = ask_coords(f'数字 {d} 按钮')
            pc['btn_digit_positions'][str(d)] = {'x': x, 'y': y}
        print()
        print("第四步: 确认下单按钮")
        x, y = ask_coords('确认/下单按钮')
        pc['btn_confirm'] = {'x': x, 'y': y}
        print()
        print("第五步: 下期/刷新按钮")
        x, y = ask_coords("等待下期按钮")
        pc['btn_next_period'] = {'x': x, 'y': y}
        pc['bet_amount_per_unit'] = 0.32
        pc['digits_per_bet'] = 2
        pc['bets_per_digit'] = 3
        pc['check_interval'] = 5
        pc['wait_after_bet'] = 3
        cfg['mode'] = 'pc'
        cfg['pc'] = pc
    else:
        android = {}
        android["adb_path"] = input("adb路径 (默认adb): ").strip() or "adb"
        android['bet_amount_per_unit'] = 0.32
        android['digits_per_bet'] = 2
        android['check_interval'] = 3
        android['wait_after_bet'] = 2
        cfg['mode'] = 'android'
        cfg['android'] = android

    with open(CONFIG_FILE, 'w', encoding='utf-8') as f:
        json.dump(cfg, f, ensure_ascii=False, indent=2)
    print(f"\n配置已保存到: {CONFIG_FILE}")
    print("现在可以运行 bot_main.py 启动自动下注了")

if __name__ == '__main__':
    main()