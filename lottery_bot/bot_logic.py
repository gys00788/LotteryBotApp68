# -*- coding: utf-8 -*-
"""叠号追号核心算法 - 纯逻辑无依赖"""
import json

def has_dup(arr, idxs):
    seen = {}
    for i in idxs:
        if arr[i] in seen:
            return True
        seen[arr[i]] = True
    return False

def unique_vals(arr, idxs):
    res, s = [], {}
    for i in idxs:
        if arr[i] not in s:
            res.append(arr[i])
            s[arr[i]] = True
    return res

def select_bet_digits(draw):
    """返回: {"digits": [d1,d2], "reason": "..."}"""
    pn = ["万","千","百","十","个"]
    if has_dup(draw, [0,1,2]) and len(unique_vals(draw, [0,1,2])) >= 2:
        return {'digits': unique_vals(draw, [0,1,2]), 'reason': '前三位(万千百)有叠号->'+str(unique_vals(draw, [0,1,2]))}
    if has_dup(draw, [2,3,4]) and len(unique_vals(draw, [2,3,4])) >= 2:
        return {'digits': unique_vals(draw, [2,3,4]), 'reason': '后三位(百十个)有叠号->'+str(unique_vals(draw, [2,3,4]))}
    if has_dup(draw, [1,2,3]) and len(unique_vals(draw, [1,2,3])) >= 2:
        return {'digits': unique_vals(draw, [1,2,3]), 'reason': '中间三位(千百十)有叠号->'+str(unique_vals(draw, [1,2,3]))}
    fallback = [draw[1], draw[3]]
    return {'digits': fallback, 'reason': '无叠号取千位'+str(draw[1])+'+十位'+str(draw[3])}

def fix2(bet, draw):
    """确保恰好2个数字"""
    if len(bet) == 0:
        return [draw[1], draw[3]]
    if len(bet) == 1:
        alt = [x for x in draw if x != bet[0]]
        bet.append(alt[0] if alt else draw[1])
        return bet
    if len(bet) > 2:
        return bet[:2]
    return bet

def judge_6bet(bet, next_draw):
    """6注判定: 2数字 * 前中后3组
    每组有对子->6倍, 无对子->3倍
    返回: {"total_odds": N, "profit_units": N-6, "results": [...]}"""
    groups = [[0,1,2], [1,2,3], [2,3,4]]
    gnames = ["前", "中", "后"]
    total_odds = 0
    results = []
    for gi, pos in enumerate(groups):
        has_pair = False
        for a in range(len(pos)):
            for b in range(a+1, len(pos)):
                if next_draw[pos[a]] == next_draw[pos[b]]:
                    has_pair = True; break
            if has_pair: break
        for di in bet:
            matched = False; mpos = -1
            for pi in pos:
                if next_draw[pi] == di:
                    matched = True; mpos = pi; break
            if matched:
                odds = 6 if has_pair else 3
                total_odds += odds
                results.append({'d':di,'g':gnames[gi],'odds':odds,'pos':mpos})
            else:
                results.append({'d':di,'g':gnames[gi],'odds':0,'pos':-1})
    return {
        'total_odds': total_odds,
        'profit_units': total_odds - 6,
        'results': results
    }

def format_draw(draw):
    return "".join(str(d) for d in draw)

def run_logic(draw, multiplier):
    sel = select_bet_digits(draw)
    bet = fix2(sel['digits'][:], draw)
    cost = 0.32 * multiplier * 2
    return {
        'draw': draw,
        'bet_digits': bet,
        'reason': sel['reason'],
        'multiplier': multiplier,
        'cost_per_unit': 0.32,
        'total_cost': round(cost, 2),
    }

def calc_profit(bet_digits, next_draw, multiplier):
    j = judge_6bet(bet_digits, next_draw)
    cost = 0.32 * multiplier * 2
    profit = j['profit_units'] * (cost / 6)
    new_mult = 1 if profit >= 0 else (1 if multiplier >= 256 else multiplier * 2)
    return {
        'profit': round(profit, 4),
        'new_multiplier': new_mult,
        'total_odds': j['total_odds'],
        'results': j['results'],
    }

def simulate(draws, initial_mult=1, initial_balance=1000):
    """回测: 用历史号码序列模拟运行"""
    mult = initial_mult
    balance = initial_balance
    max_loss = 0
    cur_loss = 0
    history = []
    for i in range(len(draws) - 1):
        if i % 10 == 0:
            print(f'  模拟进度: {i}/{len(draws)}')
        draw = draws[i]
        nd = draws[i + 1]
        if len(set(draw)) == 1:
            continue
        sel = select_bet_digits(draw)
        bet = fix2(sel['digits'][:], draw)
        p = calc_profit(bet, nd, mult)
        balance += p['profit']
        if p['profit'] < 0:
            cur_loss += 1
            max_loss = max(max_loss, cur_loss)
        else:
            cur_loss = 0
        mult = p['new_multiplier']
        history.append({
            'round': i + 1,
            'draw': format_draw(draw),
            'next': format_draw(nd),
            'bet': bet,
            'mult': mult // (1 if p['profit']>=0 else 2),
            'odds': p['total_odds'],
            'profit': round(p['profit'], 4),
            'balance': round(balance, 4),
            'reason': sel['reason'],
        })
    return {
        'final_balance': round(balance, 2),
        'total_pnl': round(balance - initial_balance, 2),
        'max_loss_streak': max_loss,
        'rounds': len(history),
        'history': history,
    }