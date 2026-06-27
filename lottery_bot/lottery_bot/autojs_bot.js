// ============================================================
// 叠号追号 - 全自动零配置手机版 (Auto.js / Hamibot)
// 无需手动配置坐标，自动识别屏幕元素
// ============================================================

"auto";
auto.waitFor();

// 请求截图权限
if (!requestScreenCapture()) {
    toast("需要截图权限");
    exit();
}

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
        return {digits: uniqueVals(d, [0,1,2]), reason: "\u524d\u4e09\u4f4d\u6709\u53e0\u53f7"};
    if (hasDup(d, [2,3,4]) && uniqueVals(d, [2,3,4]).length >= 2)
        return {digits: uniqueVals(d, [2,3,4]), reason: "\u540e\u4e09\u4f4d\u6709\u53e0\u53f7"};
    if (hasDup(d, [1,2,3]) && uniqueVals(d, [1,2,3]).length >= 2)
        return {digits: uniqueVals(d, [1,2,3]), reason: "\u4e2d\u95f4\u4e09\u4f4d\u6709\u53e0\u53f7"};
    return {digits: [d[1], d[3]], reason: "\u65e0\u53e0\u53f7\u53d6\u5343\u4f4d" + d[1] + "+" + d[3]};
}
function fix2(b, d) {
    if (b.length === 0) return [d[1], d[3]];
    if (b.length === 1) { var a = d.filter(function(x){ return x !== b[0]; }); b.push(a.length ? a[0] : d[1]); return b; }
    if (b.length > 2) return b.slice(0, 2);
    return b;
}
function judge6Bet(bet, nx) {
    var g = [[0,1,2],[1,2,3],[2,3,4]], gn = ["\u524d","\u4e2d","\u540e"], total = 0;
    for (var gi = 0; gi < 3; gi++) {
        var pos = g[gi], hp = false;
        for (var a = 0; a < pos.length; a++) { for (var b = a+1; b < pos.length; b++) { if (nx[pos[a]] === nx[pos[b]]) { hp = true; break; } } if (hp) break; }
        for (var di = 0; di < bet.length; di++) {
            for (var pi = 0; pi < pos.length; pi++) { if (nx[pos[pi]] === bet[di]) { total += (hp ? 6 : 3); break; } }
        }
    }
    return { totalOdds: total, profitUnits: total - 6 };
}
function calcProfit(bet, nx, mult) {
    var j = judge6Bet(bet, nx);
    var cost = 0.32 * mult * 2;
    var p = j.profitUnits * (cost / 6);
    var nm = (p >= 0) ? 1 : ((mult >= 256) ? 1 : mult * 2);
    return { profit: p, newMult: nm, odds: j.totalOdds };
}

// ======================= OCR \u8bfb\u53d6\u53f7\u7801 =======================
// \u4f7f\u7528\u5c4f\u5e55\u622a\u56fe + OCR, \u4e0d\u9700\u8981\u5750\u6807
function readLotteryNumber() {
    var img = captureScreen();
    if (!img) return null;
    
    try {
        var result = gmlkit.ocr(img);
        img.recycle();
        
        if (result && result.words) {
            // \u626b\u63cf\u6240\u6709\u8bc6\u522b\u5230\u7684\u6587\u5b57\uff0c\u627e\u7b2c\u4e00\u4e2a5\u4f4d\u6570\u5b57\u5e8f\u5217
            for (var i = 0; i < result.words.length; i++) {
                var text = result.words[i].text.replace(/\D/g, "");
                if (text.length >= 5) {
                    var digits = text.substring(0, 5).split("").map(function(c){ return parseInt(c); });
                    log("OCR\u8bc6\u522b: " + text.substring(0, 5));
                    return digits;
                }
            }
            
            // \u5982\u679c\u5355\u4e2a\u5355\u8bcd\u6ca1\u6709 5 \u4f4d\uff0c\u5c1d\u8bd5\u62fc\u63a5\u76f8\u90bb\u5355\u8bcd
            var allText = "";
            for (var i = 0; i < result.words.length; i++) {
                allText += result.words[i].text;
            }
            var nums = allText.replace(/\D/g, "");
            if (nums.length >= 5) {
                var digits = nums.substring(0, 5).split("").map(function(c){ return parseInt(c); });
                log("OCR\u62fc\u63a5: " + nums.substring(0, 5));
                return digits;
            }
        }
    } catch(e) {
        log("OCR\u5931\u8d25: " + e);
    }
    
    return null;
}

// ======================= \u81ea\u52a8\u67e5\u627e\u6309\u94ae =======================
// \u901a\u8fc7\u8f85\u52a9\u529f\u80fd\u6811\u81ea\u52a8\u5c3e\u5ba4\u6240\u6709\u6309\u94ae

function findAllDigitButtons() {
    // \u5c1d\u8bd5\u901a\u8fc7\u6587\u672c\u67e5\u627e\u6570\u5b57\u6309\u94ae [0-9]
    var buttons = {};
    var allClickable = classNameMatches(/.*/).clickable(true).find();
    
    for (var i = 0; i < allClickable.size(); i++) {
        var btn = allClickable.get(i);
        var text = btn.text() || btn.desc() || "";
        text = text.trim();
        if (/^\d$/.test(text)) {
            buttons[text] = btn;
            log("\u627e\u5230\u6570\u5b57\u6309\u94ae: " + text);
        }
    }
    
    // \u5982\u679c\u6ca1\u627e\u5230\uff0c\u5c1d\u8bd5\u67e5\u627e\u6240\u6709\u6309\u94ae\u5e76\u7528OCR\u8bc6\u522b\u6587\u672c
    if (Object.keys(buttons).length < 10) {
        log("\u901a\u8fc7\u8f85\u52a9\u529f\u80fd\u53ea\u627e\u5230 " + Object.keys(buttons).length + " \u4e2a\u6570\u5b57\u6309\u94ae\uff0c\u5c1d\u8bd5OCR\u8865\u5145...");
        // OCR approach will be used as fallback in placeBet
    }
    
    return buttons;
}

function findConfirmButton() {
    var keywords = ["\u786e\u8ba4", "\u4e0b\u5355", "\u6295\u6ce8", "\u786e\u5b9a", "\u63d0\u4ea4", "confirm", "submit"];
    var allClickable = classNameMatches(/.*/).clickable(true).find();
    
    for (var i = 0; i < allClickable.size(); i++) {
        var btn = allClickable.get(i);
        var text = (btn.text() || btn.desc() || "").toLowerCase();
        for (var k = 0; k < keywords.length; k++) {
            if (text.indexOf(keywords[k]) >= 0) {
                log("\u627e\u5230\u786e\u8ba4\u6309\u94ae: " + btn.text() || btn.desc());
                return btn;
            }
        }
    }
    return null;
}

// ======================= OCR \u8f85\u52a9\u67e5\u627e\u6309\u94ae =======================
// \u5f53\u8f85\u52a9\u529f\u80fd\u4e0d\u80fd\u76f4\u63a5\u627e\u5230\u6309\u94ae\u65f6\uff0c\u7528\u56fe\u50cf\u8bc6\u522b

function findButtonByOCR(digit) {
    var img = captureScreen();
    if (!img) return null;
    
    try {
        var result = gmlkit.ocr(img);
        img.recycle();
        
        if (result && result.words) {
            for (var i = 0; i < result.words.length; i++) {
                var word = result.words[i];
                if (word.text.trim() === String(digit)) {
                    log("OCR\u627e\u5230\u6570\u5b57 " + digit + " \u4f4d\u7f6e: " + JSON.stringify(word.bounds));
                    return word.bounds;
                }
            }
        }
    } catch(e) {
        log("ocr\u67e5\u627e\u5931\u8d25: " + e);
    }
    
    return null;
}

// ======================= \u81ea\u52a8\u4e0b\u5355 =======================
function clickElement(el) {
    if (!el) return false;
    var bounds = el.bounds();
    var cx = bounds.left + Math.floor((bounds.right - bounds.left) / 2);
    var cy = bounds.top + Math.floor((bounds.bottom - bounds.top) / 2);
    click(cx, cy);
    sleep(200);
    return true;
}

function clickBounds(bounds) {
    if (!bounds) return false;
    var cx, cy;
    if (bounds.centerX) { cx = bounds.centerX(); cy = bounds.centerY(); }
    else { cx = bounds.left + Math.floor((bounds.right - bounds.left) / 2); cy = bounds.top + Math.floor((bounds.bottom - bounds.top) / 2); }
    click(cx, cy);
    sleep(200);
    return true;
}

function placeBet(digits) {
    log("\u4e0b\u6ce8\u6570\u5b57: " + JSON.stringify(digits));
    
    // \u5c1d\u8bd5\u901a\u8fc7\u8f85\u52a9\u529f\u80fd\u67e5\u627e\u5e76\u70b9\u51fb\u6bcf\u4e2a\u6570\u5b57\u6309\u94ae
    for (var i = 0; i < digits.length; i++) {
        var d = String(digits[i]);
        var found = false;
        
        // \u65b9\u6cd5 1: \u901a\u8fc7\u8f85\u52a9\u529f\u80fd\u6587\u672c\u67e5\u627e
        try {
            var btn = text(d).clickable(true).findOne(1000);
            if (btn) {
                clickElement(btn);
                found = true;
                log("  \u70b9\u51fb\u6570\u5b57 " + d + " (\u8f85\u52a9\u529f\u80fd)");
            }
        } catch(e) {}
        
        // \u65b9\u6cd5 2: \u901a\u8fc7 desc \u67e5\u627e
        if (!found) {
            try {
                var btn = desc(d).clickable(true).findOne(1000);
                if (btn) {
                    clickElement(btn);
                    found = true;
                    log("  \u70b9\u51fb\u6570\u5b57 " + d + " (desc)");
                }
            } catch(e) {}
        }
        
        // \u65b9\u6cd5 3: OCR \u67e5\u627e\u5750\u6807\u70b9\u51fb
        if (!found) {
            var bounds = findButtonByOCR(d);
            if (bounds) {
                clickBounds(bounds);
                found = true;
                log("  \u70b9\u51fb\u6570\u5b57 " + d + " (OCR)");
            }
        }
        
        sleep(300);
    }
    
    // \u70b9\u51fb\u786e\u8ba4\u6309\u94ae
    var confirmBtn = findConfirmButton();
    if (confirmBtn) {
        clickElement(confirmBtn);
        log("\u70b9\u51fb\u786e\u8ba4\u4e0b\u5355");
    } else {
        // \u5982\u679c\u627e\u4e0d\u5230\u786e\u8ba4\u6309\u94ae\uff0c\u5c1d\u8bd5\u5728\u5c4f\u5e55\u4e0b\u534a\u90e8\u5206\u627e
        log("\u672a\u627e\u5230\u786e\u8ba4\u6309\u94ae\uff0c\u5c1d\u8bd5\u5728\u5e95\u90e8\u67e5\u627e...");
        try {
            // \u5c1d\u8bd5\u627e\u6700\u540e\u4e00\u4e2a\u53ef\u70b9\u51fb\u7684\u5927\u6309\u94ae
            var all = classNameMatches(/.*/).clickable(true).find();
            if (all.size() > 0) {
                var last = all.get(all.size() - 1);
                clickElement(last);
                log("\u70b9\u51fb\u6700\u540e\u4e00\u4e2a\u6309\u94ae");
            }
        } catch(e) {}
    }
    
    sleep(2000);
}

// \u627e\u5230\u5f53\u524d\u671f\u6570/\u5f00\u5956\u53f7\u7684\u6587\u672c\u5143\u7d20
function findDrawText() {
    try {
        // \u5c1d\u8bd5\u901a\u8fc7\u5173\u952e\u8bcd\u67e5\u627e
        var kws = ["\u671f", "\u5f00\u5956", "NO", "\u7b2c"];
        for (var k = 0; k < kws.length; k++) {
            try {
                var el = textContains(kws[k]).findOne(500);
                if (el) {
                    var t = el.text() || "";
                    var nums = t.replace(/\D/g, "");
                    if (nums.length >= 5) {
                        return nums.substring(0, 5).split("").map(function(c){ return parseInt(c); });
                    }
                }
            } catch(e) {}
        }
    } catch(e) {}
    return null;
}

// ======================= \u4e3b\u5faa\u73af =======================
function main() {
    toast("\u53e0\u53f7\u8ffd\u53f7\u673a\u5668\u4eba\u542f\u52a8");
    log("=== \u81ea\u52a8\u5316\u673a\u5668\u4eba\u542f\u52a8 ===");
    log("\u521d\u59cb\u4f59\u989d: " + state.balance);
    
    // \u9884\u70ed: \u5c1d\u8bd5\u627e\u6570\u5b57\u6309\u94ae
    var buttons = findAllDigitButtons();
    log("\u627e\u5230 " + Object.keys(buttons).length + "/10 \u4e2a\u6570\u5b57\u6309\u94ae");
    
    while (state.running) {
        try {
            // 1. \u5c1d\u8bd5\u8bfb\u53d6\u5f00\u5956\u53f7\u7801
            var draw = readLotteryNumber();
            
            // 2. \u5c1d\u8bd5\u901a\u8fc7\u6587\u672c\u5143\u7d20\u8bfb\u53d6
            if (!draw) {
                draw = findDrawText();
            }
            
            if (!draw) {
                log("\u672a\u8bc6\u522b\u5230\u5f00\u5956\u53f7\u7801\uff0c\u7b49\u5f853\u79d2...");
                sleep(3000);
                continue;
            }
            
            var drawStr = draw.join("");
            log("\u5f00\u5956\u53f7\u7801: " + drawStr);
            
            // 3. \u68c0\u67e5\u662f\u5426\u4e3a\u65b0\u671f
            if (drawStr === state.lastDraw) {
                log("\u53f7\u7801\u672a\u66f4\u65b0\uff0c\u7b49\u5f85...");
                sleep(2000);
                continue;
            }
            state.lastDraw = drawStr;
            
            // 4. \u5168\u540c\u53f7\u68c0\u67e5
            var numSet = {};
            for (var i = 0; i < draw.length; i++) numSet[draw[i]] = true;
            if (Object.keys(numSet).length === 1) {
                log("\u5168\u540c\u53f7(" + draw[0] + "x5), \u8df3\u8fc7");
                sleep(3000);
                continue;
            }
            
            // 5. \u5224\u5b9a\u4e0a\u671f\u7ed3\u679c
            if (state.lastBetDigits && state.lastBetMult) {
                var p = calcProfit(state.lastBetDigits, draw, state.lastBetMult);
                state.balance += p.profit;
                state.pnl += p.profit;
                if (p.profit < 0) { state.curLoss++; if (state.curLoss > state.maxLoss) state.maxLoss = state.curLoss; }
                else { state.curLoss = 0; }
                var newM = (p.profit >= 0) ? 1 : ((state.multiplier >= 256) ? 1 : state.multiplier * 2);
                state.multiplier = newM;
                log("\u7ed3\u679c: " + (p.profit >= 0 ? "\u8d62" : "\u4e8f") + " " + p.profit.toFixed(2) + " \u4f59\u989d:" + state.balance.toFixed(2) + " \u500d\u6570:" + state.multiplier + "x");
            }
            
            // 6. \u9009\u53f7
            var sel = selectBetDigits(draw);
            var bet = fix2(sel.digits.slice(), draw);
            state.lastBetDigits = bet.slice();
            state.lastBetMult = state.multiplier;
            log("\u9009\u53f7: " + sel.reason + " -> " + JSON.stringify(bet));
            
            // 7. \u81ea\u52a8\u4e0b\u5355
            placeBet(bet);
            state.round++;
            
            // 8. \u7b49\u5f85\u4e0b\u671f
            log("\u7b49\u5f85\u4e0b\u671f\u5f00\u5956...");
            sleep(3000);
            
        } catch(e) {
            log("\u5f02\u5e38: " + e);
            sleep(5000);
        }
    }
}

// ======================= \u542f\u52a8 =======================
main();
