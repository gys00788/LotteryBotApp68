// ============================================================
// 叠号追号 - 免截图版 (Auto.js)
// 仅使用无障碍服务读取屏幕，无需截图权限
// ============================================================

"auto";
auto.waitFor();

// ======================= 状态 =======================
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
    running: true
};

// ======================= 核心算法 =======================
function hasDup(a, i) {
    var s = {};
    for (var j = 0; j < i.length; j++) { if (s[a[i[j]]]) return true; s[a[i[j]]] = true; }
    return false;
}
function uq(a, i) {
    var r = [], s = {};
    for (var j = 0; j < i.length; j++) { if (!s[a[i[j]]]) { r.push(a[i[j]]); s[a[i[j]]] = true; } }
    return r;
}
function sel(d) {
    if (hasDup(d, [0,1,2]) && uq(d, [0,1,2]).length >= 2) return {d: uq(d, [0,1,2]), r: "\u524d\u4e09\u4f4d\u6709\u53e0\u53f7"};
    if (hasDup(d, [2,3,4]) && uq(d, [2,3,4]).length >= 2) return {d: uq(d, [2,3,4]), r: "\u540e\u4e09\u4f4d\u6709\u53e0\u53f7"};
    if (hasDup(d, [1,2,3]) && uq(d, [1,2,3]).length >= 2) return {d: uq(d, [1,2,3]), r: "\u4e2d\u95f4\u4e09\u4f4d\u6709\u53e0\u53f7"};
    return {d: [d[1], d[3]], r: "\u65e0\u53e0\u53f7\u53d6" + d[1] + "+" + d[3]};
}
function f2(b, d) {
    if (b.length === 0) return [d[1], d[3]];
    if (b.length === 1) { var a = d.filter(function(x) { return x !== b[0]; }); b.push(a.length ? a[0] : d[1]); return b; }
    if (b.length > 2) return b.slice(0, 2);
    return b;
}
function jg(b, n) {
    var g = [[0,1,2],[1,2,3],[2,3,4]], t = 0;
    for (var i = 0; i < 3; i++) {
        var p = g[i], h = false;
        for (var a = 0; a < p.length; a++) { for (var b2 = a+1; b2 < p.length; b2++) { if (n[p[a]] === n[p[b2]]) { h = true; break; } } if (h) break; }
        for (var j = 0; j < b.length; j++) { for (var k = 0; k < p.length; k++) { if (n[p[k]] === b[j]) { t += (h ? 6 : 3); break; } } }
    }
    return {o: t, p: t - 6};
}
function cp(b, n, m) {
    var j = jg(b, n);
    var c = 0.32 * m * 2;
    var p = j.p * (c / 6);
    var nm = (p >= 0) ? 1 : ((m >= 256) ? 1 : m * 2);
    return {p: p, m: nm, o: j.o};
}

// ======================= 无障碍读取屏幕 =======================
// 无需截图权限，通过无障碍服务直接获取屏幕文本

function readLotteryNumber() {
    // 方法1: 扫描所有节点，找5位数字
    try {
        var all = classNameMatches(/.*/).find();
        for (var i = 0; i < all.size(); i++) {
            try {
                var text = all.get(i).text() || "";
                var nums = text.replace(/\D/g, "");
                if (nums.length >= 5) {
                    log("无障碍读号: " + nums.substring(0, 5));
                    return nums.substring(0, 5).split("").map(function(c) { return parseInt(c); });
                }
            } catch(e) {}
        }
    } catch(e) {}
    
    // 方法2: 按关键词搜索
    try {
        var kws = ["\u671f", "\u5f00\u5956", "NO", "\u7b2c"];
        for (var k = 0; k < kws.length; k++) {
            try {
                var els = textContains(kws[k]).find();
                for (var i = 0; i < els.size(); i++) {
                    var t = els.get(i).text() || "";
                    var nums = t.replace(/\D/g, "");
                    if (nums.length >= 5) {
                        return nums.substring(0, 5).split("").map(function(c) { return parseInt(c); });
                    }
                }
            } catch(e) {}
        }
    } catch(e) {}
    
    return null;
}

function findDigitButtons() {
    var btns = {};
    try {
        var arr = classNameMatches(/.*/).clickable(true).find();
        for (var i = 0; i < arr.size(); i++) {
            try {
                var text = arr.get(i).text() || arr.get(i).desc() || "";
                text = text.trim();
                if (/^\d$/.test(text)) {
                    btns[text] = arr.get(i);
                    log("\u627e\u5230\u6570\u5b57\u6309\u94ae: " + text);
                }
            } catch(e) {}
        }
    } catch(e) {}
    log("\u5df2\u627e\u5230 " + Object.keys(btns).length + "/10 \u4e2a\u6570\u5b57\u6309\u94ae");
    return btns;
}

function findConfirmBtn() {
    var kws = ["\u786e\u8ba4", "\u4e0b\u5355", "\u6295\u6ce8", "\u786e\u5b9a", "\u63d0\u4ea4"];
    try {
        var arr = classNameMatches(/.*/).clickable(true).find();
        for (var i = 0; i < arr.size(); i++) {
            try {
                var t = (arr.get(i).text() || arr.get(i).desc() || "").toLowerCase();
                for (var k = 0; k < kws.length; k++) {
                    if (t.indexOf(kws[k]) >= 0) {
                        log("\u627e\u5230\u786e\u8ba4\u6309\u94ae");
                        return arr.get(i);
                    }
                }
            } catch(e) {}
        }
    } catch(e) {}
    return null;
}

// ======================= 点击操作 =======================

function clickEl(el) {
    try {
        var b = el.bounds();
        click(b.centerX(), b.centerY());
        sleep(200);
        return true;
    } catch(e) {}
    return false;
}

function clickDigit(d, btns) {
    var s = String(d);
    // 优先使用已找到的按钮
    if (btns && btns[s]) {
        if (clickEl(btns[s])) { log("  \u70b9 " + s); return true; }
    }
    // 按文本搜索
    try {
        var el = text(s).clickable(true).findOne(500);
        if (el) { clickEl(el); log("  \u70b9 " + s); return true; }
    } catch(e) {}
    // 按desc搜索
    try {
        var el = desc(s).clickable(true).findOne(500);
        if (el) { clickEl(el); log("  \u70b9 " + s); return true; }
    } catch(e) {}
    log("  \u672a\u627e\u5230\u6570\u5b57 " + s);
    return false;
}

function placeBet(digits, btns) {
    log("\u4e0b\u5355: " + JSON.stringify(digits));
    for (var i = 0; i < digits.length; i++) {
        clickDigit(digits[i], btns);
        sleep(300);
    }
    var confirm = findConfirmBtn();
    if (confirm) { clickEl(confirm); log("\u786e\u8ba4\u4e0b\u5355"); }
    sleep(2000);
}

// ======================= 主循环 =======================
function main() {
    // 请求无障碍权限
    auto.waitFor();
    
    toast("\u53e0\u53f7\u673a\u5668\u4eba\u542f\u52a8");
    log("=== \u53e0\u53f7\u8ffd\u53f7\u673a\u5668\u4eba(\u65e0\u622a\u56fe\u7248) ===");
    
    // 预扫描按钮
    var btns = {};
    sleep(2000);
    
    while (state.running) {
        try {
            // 定期刷新按钮列表
            btns = findDigitButtons();
            
            // 1. 读号
            var draw = readLotteryNumber();
            if (!draw) {
                log("\u672a\u8bc6\u522b\u5230\u5f00\u5956\u53f7");
                sleep(3000);
                continue;
            }
            
            var ds = draw.join("");
            log("\u5f00\u5956: " + ds);
            
            if (ds === state.lastDraw) {
                log("\u53f7\u7801\u672a\u66f4\u65b0");
                sleep(2000);
                continue;
            }
            state.lastDraw = ds;
            
            // 2. 全同号
            var set = {};
            for (var i = 0; i < draw.length; i++) set[draw[i]] = true;
            if (Object.keys(set).length === 1) {
                log("\u5168\u540c\u53f7\u8df3\u8fc7");
                sleep(3000);
                continue;
            }
            
            // 3. 判定上期
            if (state.lastBetDigits && state.lastBetMult != null) {
                var r = cp(state.lastBetDigits, draw, state.lastBetMult);
                state.balance += r.p;
                state.pnl += r.p;
                if (r.p < 0) { state.curLoss++; if (state.curLoss > state.maxLoss) state.maxLoss = state.curLoss; }
                else { state.curLoss = 0; }
                state.multiplier = r.m;
                log((r.p >= 0 ? "\u8d62" : "\u4e8f") + " " + r.p.toFixed(2) + " \u4f59:" + state.balance.toFixed(2));
            }
            
            // 4. 选号
            var s = sel(draw);
            var bet = f2(s.d.slice(), draw);
            state.lastBetDigits = bet.slice();
            state.lastBetMult = state.multiplier;
            log(s.r + " -> " + JSON.stringify(bet) + " x" + state.multiplier);
            
            // 5. 下单
            placeBet(bet, btns);
            state.round++;
            
            log("\u7b49\u5f85\u4e0b\u671f...");
            sleep(3000);
            
        } catch(e) {
            log("\u5f02\u5e38: " + e);
            sleep(5000);
        }
    }
}

main();
