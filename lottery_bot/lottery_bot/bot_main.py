# -*- coding: utf-8 -*-
"""叠号追号自动化机器人主程序"""
import sys, os, time, json
from datetime import datetime
from bot_logic import *
try:
    import pyautogui
    import pytesseract
    from PIL import Image
except ImportError as e:
    print(f'缺少依赖: {e}')
    print('安装: pip install pyautogui pytesseract pillow opencv-python')
    sys.exit(1)

BASE = os.path.dirname(__file__)
CONFIG_FILE = os.path.join(BASE, 'bot_config.json')

class AutoBot:
    def __init__(self, config_file):
        with open(config_file) as f:
            self.cfg = json.load(f)
        self.multiplier = 1
        self.balance = 1000.0
        self.pnl = 0.0
        self.history = []
        self.last_bet = None
        self.running = False
        self.last_draw = None
        # Tesseract路径
        for p in [r'C:\Program Files\Tesseract-OCR\tesseract.exe',
                  r'C:\Program Files (x86)\Tesseract-OCR\tesseract.exe']:
            if os.path.exists(p):
                pytesseract.pytesseract.tesseract_cmd = p; break

    def log(self, msg):
        t = datetime.now().strftime('%H:%M:%S')
        print(f'[{t}] {msg}')

    def read_lottery(self):
        r = self.cfg['pc']['region_lottery']
        try:
            img = pyautogui.screenshot(region=(r['x'],r['y'],r['w'],r['h']))
            gray = img.convert('L').point(lambda x: 0 if x<128 else 255)
            txt = pytesseract.image_to_string(gray, config='--psm 7 -c tessedit_char_whitelist=0123456789')
            nums = [int(c) for c in txt if c.isdigit()]
            if len(nums) >= 5:
                return nums[:5]
        except:
            pass
        return None

    def click(self, x, y, desc=''):
        pyautogui.click(x, y)
        time.sleep(0.3)

    def bet_digit(self, d):
        pos = self.cfg['pc']['btn_digit_positions'].get(str(d))
        if pos:
            self.click(pos['x'], pos['y'], f'数字{d}')

    def place_bet(self, digits):
        for d in digits:
            self.bet_digit(d)
        c = self.cfg['pc']['btn_confirm']
        self.click(c['x'], c['y'], '确认下单')
        time.sleep(self.cfg['pc'].get('wait_after_bet', 3))

    def run_round(self):
        draw = self.read_lottery()
        if not draw:
            return False
        ds = format_draw(draw)
        if ds == self.last_draw:
            time.sleep(2)
            return False
        self.last_draw = ds
        self.log(f'开奖: {ds}')
        if len(set(draw)) == 1:
            self.log(f'全同号({draw[0]}x5)跳过')
            return True
        sel = select_bet_digits(draw)
        bet = fix2(sel['digits'][:], draw)
        cost = 0.32 * self.multiplier * 2
        self.log(f'选号: {sel["reason"]}')
        self.log(f'下注: {bet} x{self.multiplier}倍 = {cost:.2f}元')
        self.place_bet(bet)
        self.last_bet = {'draw': draw, 'bet': bet, 'mult': self.multiplier, 'cost': cost}
        return True

    def check_result(self):
        if not self.last_bet:
            return
        draw = self.read_lottery()
        if not draw:
            return
        ds = format_draw(draw)
        if ds == self.last_draw:
            return
        p = calc_profit(self.last_bet['bet'], draw, self.last_bet['mult'])
        self.balance += p['profit']
        self.pnl += p['profit']
        self.multiplier = p['new_multiplier']
        status = '赢' if p['profit'] >= 0 else '亏'
        self.log(f'结果: {status} {p["profit"]:+.2f} 余额:{self.balance:.2f} 倍数:{self.multiplier}x')
        self.last_bet = None

    def run(self):
        self.running = True
        self.log('=== 机器人启动 ===')
        while self.running:
            try:
                if not self.last_bet:
                    self.run_round()
                    time.sleep(self.cfg['pc']['check_interval'])
                else:
                    self.check_result()
                    time.sleep(2)
            except KeyboardInterrupt:
                self.log('用户终止'); break
            except Exception as e:
                self.log(f'异常: {e}'); time.sleep(5)
        self.running = False
        self.log(f'最终: 盈亏{self.pnl:+.2f}')

if __name__ == '__main__':
    f = CONFIG_FILE
    if not os.path.exists(f):
        print('请先运行 setup_config.py 配置坐标')
        sys.exit(1)
    AutoBot(f).run()