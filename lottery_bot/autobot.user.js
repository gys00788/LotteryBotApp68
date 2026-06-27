// ==UserScript==
// @name         叠号追号自动化机器人
// @namespace    lottery-bot
// @version      1.0
// @description  自动识别开奖号码、自动选号、自动下单、自动翻倍追号
// @author       codex
// @match        *://*/*
// @grant        none
// ==/UserScript==

(function() {
    "use strict";

    // ======================= 配置 =======================
    // 用户可以在这里调整策略参数
    // 根据实际网页结构修改选择器
    var CONFIG = {
        // 开奖号码元素的 CSS 选择器
        // 需要根据实际网页修改
        drawSelector: ".lottery-number, .draw-number, .open-number, [class*=number], [id*=number]",
        
        // 数字按钮的选择规则
        digitButtonRule: function(d) {
            // 尝试多种可能的选择器
            var selectors = [
                'button:contains("' + d + '")',
                '[class*=btn][class*="' + d + '"]',
                '.number-btn[data-value="' + d + '"]',
                '.num-btn-' + d,
                '#num-' + d,
                'a:contains("' + d + '")',
                'span:contains("' + d + '")',
                // 在 0-9 的按钮网格中查找
                '.num-grid button:nth-child(' + (d + 1) + ')',
                '.keypad button:nth-child(' + (d + 1) + ')'
            ];
            for (var i = 0; i < selectors.length; i++) {
                try {
                    var el = document.querySelector(selectors[i]);
                    if (el && el.textContent.trim() === String(d)) return el;
                } catch(e) {}
            }
            return null;
        },
        
        // 确认下单按钮选择器
        confirmSelectors: [
            'button:contains("确认")', 'button:contains("下单")',
            'button:contains("投注")', 'a:contains("确认")',
            'a:contains("下单")', '[class*=confirm]', '[class*=submit]',
            'input[type=submit]', 'button[type=submit]'
        ],
        
        // 下单金额每单元
        betAmountPerDigit: 0.32,
        maxMultiplier: 256,
        checkInterval: 3000,
        waitAfterBet: 2000,
        autoStart: false  // 设为 true 则加载页面后自动启动
    };

    // ======================= 核心算法 =======================
    function hasDup(arr, idxs) {
        var s = {};
        for (var i = 0; i < idxs.length; i++) {
            if (s[arr[idxs[i]]]) return true;
            s[arr[idxs[i]]] = true;
        }
        return false;
    }

    function uniqueVals(arr, idxs) {
        var r = [], s = {};
        for (var i = 0; i < idxs.length; i++) {
            if (!s[arr[idxs[i]]]) { r.push(arr[idxs[i]]); s[arr[idxs[i]]] = true; }
        }
        return r;
    }

    function selectBetDigits(d) {
        if (hasDup(d, [0,1,2]) && uniqueVals(d, [0,1,2]).length >= 2)
            return {digits: uniqueVals(d, [0,1,2]), reason: "前三位有叠号"};
        if (hasDup(d, [2,3,4]) && uniqueVals(d, [2,3,4]).length >= 2)
            return {digits: uniqueVals(d, [2,3,4]), reason: "后三位有叠号"};
        if (hasDup(d, [1,2,3]) && uniqueVals(d, [1,2,3]).length >= 2)
            return {digits: uniqueVals(d, [1,2,3]), reason: "中间三位有叠号"};
        return {digits: [d[1], d[3]], reason: "无叠号取千位" + d[1] + "+" + d[3]};
    }

    function fix2(b, d) {
        if (b.length === 0) return [d[1], d[3]];
        if (b.length === 1) { var a = d.filter(function(x){ return x !== b[0]; }); b.push(a.length ? a[0] : d[1]); return b; }
        if (b.length > 2) return b.slice(0, 2);
        return b;
    }

    function judge6Bet(bet, nx) {
        var groups = [[0,1,2],[1,2,3],[2,3,4]], total = 0;
        for (var gi = 0; gi < 3; gi++) {
            var pos = groups[gi], hp = false;
            for (var a = 0; a < pos.length; a++) { for (var b = a+1; b < pos.length; b++) { if (nx[pos[a]] === nx[pos[b]]) { hp = true; break; } } if (hp) break; }
            for (var di = 0; di < bet.length; di++) {
                for (var pi = 0; pi < pos.length; pi++) { if (nx[pos[pi]] === bet[di]) { total += (hp ? 6 : 3); break; } }
            }
        }
        return { totalOdds: total, profitUnits: total - 6 };
    }

    function calcProfit(bet, nx, mult) {
        var j = judge6Bet(bet, nx);
        var cost = CONFIG.betAmountPerDigit * mult * 2;
        var p = j.profitUnits * (cost / 6);
        var nm = (p >= 0) ? 1 : ((mult >= CONFIG.maxMultiplier) ? 1 : mult * 2);
        return { profit: p, newMult: nm, odds: j.totalOdds };
    }

    // ======================= 网页操作 =======================
    // 通过 DOM API 读取和操作页面，不需要权限

    function readDrawNumber() {
        // 尝试多种方式读取开奖号码
        var result = null;
        
        // 方法 1: CSS 选择器
        try {
            var el = document.querySelector(CONFIG.drawSelector);
            if (el) {
                var text = el.textContent.trim().replace(/\D/g, "");
                if (text.length >= 5) {
                    result = text.substring(0, 5).split("").map(function(c){ return parseInt(c); });
                }
            }
        } catch(e) {}
        
        // 方法 2: 搜索包含 5 位数字的元素
        if (!result) {
            try {
                var all = document.querySelectorAll("*");
                for (var i = 0; i < all.length; i++) {
                    if (all[i].children.length === 0 && all[i].textContent) {
                        var nums = all[i].textContent.trim().replace(/\D/g, "");
                        if (nums.length >= 5) {
                            result = nums.substring(0, 5).split("").map(function(c){ return parseInt(c); });
                            break;
                        }
                    }
                }
            } catch(e) {}
        }
        
        return result;
    }

    function findElementByText(tag, text) {
        try {
            var all = document.querySelectorAll(tag || "*");
            for (var i = 0; i < all.length; i++) {
                if (all[i].textContent.trim() === String(text)) {
                    return all[i];
                }
            }
        } catch(e) {}
        return null;
    }

    function clickButton(text) {
        // 尝试多种方式点击
        var el = null;
        
        // 方法 1: 通过文本完全匹配
        try {
            var all = document.querySelectorAll("button, a, input, span, div");
            for (var i = 0; i < all.length; i++) {
                if (all[i].textContent.trim() === String(text) || 
                    all[i].getAttribute("data-value") === String(text)) {
                    el = all[i]; break;
                }
            }
        } catch(e) {}
        
        if (el) { el.click(); console.log("\u70b9\u51fb: " + text); return true; }
        return false;
    }

    function clickDigit(d) {
        // 方法 1: CONFIG 规则
        var el = CONFIG.digitButtonRule(d);
        if (el) { el.click(); return true; }
        
        // 方法 2: 搜索全局文本
        return clickButton(d);
    }

    function findConfirmButton() {
        for (var i = 0; i < CONFIG.confirmSelectors.length; i++) {
            try {
                var el = document.querySelector(CONFIG.confirmSelectors[i]);
                if (el) return el;
            } catch(e) {}
        }
        
        // 关键词搜索
        var keywords = ["确认", "下单", "投注", "提交", "confirm", "submit"];
        try {
            var all = document.querySelectorAll("button, a, input[type=submit], input[type=button]");
            for (var i = 0; i < all.length; i++) {
                var t = (all[i].textContent || all[i].value || "").toLowerCase();
                for (var k = 0; k < keywords.length; k++) {
                    if (t.indexOf(keywords[k]) >= 0) return all[i];
                }
            }
        } catch(e) {}
        
        return null;
    }

    function placeBet(digits) {
        console.log("\u4e0b\u5355\u6570\u5b57: " + JSON.stringify(digits));
        
        for (var i = 0; i < digits.length; i++) {
            clickDigit(digits[i]);
            sleep(200);
        }
        
        var confirmBtn = findConfirmButton();
        if (confirmBtn) {
            confirmBtn.click();
            console.log("\u70b9\u51fb\u786e\u8ba4\u4e0b\u5355");
        }
        
        sleep(CONFIG.waitAfterBet);
    }

    // ======================= 状态管理 =======================
    var state = {
        multiplier: 1,
        balance: 1000,
        pnl: 0,
        maxLoss: 0,
        curLoss: 0,
        lastDraw: null,
        lastBetDigits: null,
        lastBetMult: null,
        round: 0,
        running: false,
        timer: null
    };

    function sleep(ms) {
        var start = Date.now();
        while (Date.now() - start < ms) {}
    }

    // ======================= 主循环 =======================
    function runOneCycle() {
        // 1. 读取当前开奖号
        var draw = readDrawNumber();
        if (!draw) {
            console.log("\u672a\u8bc6\u522b\u5230\u5f00\u5956\u53f7\u7801");
            return false;
        }
        
        var drawStr = draw.join("");
        console.log("\u5f00\u5956: " + drawStr);
        
        // 2. 检查新期
        if (drawStr === state.lastDraw) {
            return false;
        }
        state.lastDraw = drawStr;
        
        // 3. 全同号检查
        var set = new Set(draw);
        if (set.size === 1) {
            console.log("\u5168\u540c\u53f7\u8df3\u8fc7");
            return true;
        }
        
        // 4. 判定上期
        if (state.lastBetDigits && state.lastBetMult) {
            var p = calcProfit(state.lastBetDigits, draw, state.lastBetMult);
            state.balance += p.profit;
            state.pnl += p.profit;
            if (p.profit < 0) { state.curLoss++; if (state.curLoss > state.maxLoss) state.maxLoss = state.curLoss; }
            else { state.curLoss = 0; }
            state.multiplier = p.newMult;
            console.log((p.profit >= 0 ? "\u8d62" : "\u4e8f") + " " + p.profit.toFixed(2) + " \u4f59\u989d:" + state.balance.toFixed(2));
        }
        
        // 5. 选号
        var sel = selectBetDigits(draw);
        var bet = fix2(sel.digits.slice(), draw);
        state.lastBetDigits = bet.slice();
        state.lastBetMult = state.multiplier;
        console.log("\u9009\u53f7: " + sel.reason + " -> " + JSON.stringify(bet) + " x" + state.multiplier);
        
        // 6. 下单
        placeBet(bet);
        state.round++;
        
        return true;
    }

    function startBot() {
        if (state.running) return;
        state.running = true;
        console.log("=== 叠号追号机器人启动 ===");
        console.log("当前网页: " + window.location.href);
        
        // 显示控制面板
        showControlPanel();
        
        state.timer = setInterval(function() {
            try {
                runOneCycle();
            } catch(e) {
                console.error("\u5f02\u5e38: " + e.message);
            }
        }, CONFIG.checkInterval);
    }

    function stopBot() {
        state.running = false;
        if (state.timer) { clearInterval(state.timer); state.timer = null; }
        console.log("=== 机器人已停止 ===");
        hideControlPanel();
    }

    // ======================= 控制面板 =======================
    function showControlPanel() {
        var panel = document.getElementById("lottery-bot-panel");
        if (panel) { panel.style.display = "block"; return; }
        
        panel = document.createElement("div");
        panel.id = "lottery-bot-panel";
        panel.style.cssText = "position:fixed;top:0;right:0;z-index:99999;background:#222;color:#0f0;padding:8px 12px;font-size:12px;font-family:monospace;border-radius:0 0 0 8px;max-width:200px";
        
        panel.innerHTML = "<div style=display:flex;gap:8px;align-items:center>" +
            "<span style=color:#f0b45a;font-weight:700>叠号机器人</span>" +
            "<span style=color:#4ade80>● 运行中</span>" +
            "<button id=bot-stop-btn style='background:#f44;border:none;color:#fff;padding:2px 8px;border-radius:4px;cursor:pointer'>停止</button></div>" +
            "<div id=bot-status style=margin-top:4px;color:#aaa;font-size:11px>等待识别...</div>";
        
        document.body.appendChild(panel);
        
        document.getElementById("bot-stop-btn").onclick = function() {
            stopBot();
        };
    }

    function hideControlPanel() {
        var panel = document.getElementById("lottery-bot-panel");
        if (panel) panel.style.display = "none";
    }

    function updateStatus(msg) {
        var el = document.getElementById("bot-status");
        if (el) el.textContent = msg;
    }

    // ======================= 启动 =======================
    // 自动启动或等待用户手动启动
    if (CONFIG.autoStart) {
        // 等待页面加载完成
        if (document.readyState === "complete") {
            setTimeout(startBot, 1000);
        } else {
            window.addEventListener("load", function() { setTimeout(startBot, 1000); });
        }
    } else {
        // 显示启动按钮
        window.addEventListener("load", function() {
            var btn = document.createElement("div");
            btn.id = "bot-start-btn";
            btn.textContent = "▶ 叠号机器人";
            btn.style.cssText = "position:fixed;bottom:20px;right:20px;z-index:99999;background:#f0b45a;color:#222;padding:10px 18px;border-radius:8px;font-size:14px;font-weight:700;cursor:pointer;box-shadow:0 2px 10px rgba(0,0,0,.5)";
            btn.onclick = function() { btn.remove(); startBot(); };
            document.body.appendChild(btn);
            
            // 3秒后自动启动
            setTimeout(function() {
                if (!state.running) { btn.click(); }
            }, 3000);
        });
    }

    console.log("叠号追号脚本已加载");
    console.log("点击右下角按钮启动自动化");
})();
