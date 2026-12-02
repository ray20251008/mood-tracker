/**
 * 統一大容量儲存引擎 (AppStorage)
 * 支援三層儲存模式（自動偵測並升級）：
 *   1. 'server'       : 本機檔案伺服器模式 (啟動大容量系統.bat -> data/database.json，容量依硬碟空間，無上限)
 *   2. 'indexeddb'    : 瀏覽器 IndexedDB 大容量資料庫 (數百 MB 以上，可存上萬筆)
 *   3. 'localStorage' : 壓縮相容模式 (LZ-UTF16 壓縮，節省約 65~75% 空間 + 空間診斷工具)
 */
(function (global) {
    'use strict';

    const DB_NAME = 'RuixiangBehaviorDB_v1';
    const DB_VERSION = 1;
    const STORE_NAME = 'kv';
    const LZ_PREFIX = '__LZ16__';
    const OWN_LOCAL_KEYS = new Set([
        'comprehensiveRecords',
        'assessmentRecords',
        'serviceObservationRecords',
        'emotionRecords',
        'comprehensiveRecordDraft_v1',
        'serviceObservationDraft_v1',
        'geminiApiKey',
        'restored_lin_zhixian_20261027_v2'
    ]);

    // =========================================================================
    // 1. 內建 LZ-String UTF16 壓縮器 (零外部依賴，專為 localStorage 安全儲存設計)
    // =========================================================================
    const LZString = (function () {
        const f = String.fromCharCode;

        function _compress(uncompressed, bitsPerChar, getCharFromInt) {
            if (uncompressed == null) return '';
            let i, value;
            const context_dictionary = {};
            const context_dictionaryToCreate = {};
            let context_c = '';
            let context_wc = '';
            let context_w = '';
            let context_enlargeIn = 2;
            let context_dictSize = 3;
            let context_numBits = 2;
            const context_data = [];
            let context_data_val = 0;
            let context_data_position = 0;

            for (let ii = 0; ii < uncompressed.length; ii += 1) {
                context_c = uncompressed.charAt(ii);
                if (!Object.prototype.hasOwnProperty.call(context_dictionary, context_c)) {
                    context_dictionary[context_c] = context_dictSize++;
                    context_dictionaryToCreate[context_c] = true;
                }

                context_wc = context_w + context_c;
                if (Object.prototype.hasOwnProperty.call(context_dictionary, context_wc)) {
                    context_w = context_wc;
                } else {
                    if (Object.prototype.hasOwnProperty.call(context_dictionaryToCreate, context_w)) {
                        if (context_w.charCodeAt(0) < 256) {
                            for (i = 0; i < context_numBits; i++) {
                                context_data_val = (context_data_val << 1);
                                if (context_data_position === bitsPerChar - 1) {
                                    context_data_position = 0;
                                    context_data.push(getCharFromInt(context_data_val));
                                    context_data_val = 0;
                                } else {
                                    context_data_position++;
                                }
                            }
                            value = context_w.charCodeAt(0);
                            for (i = 0; i < 8; i++) {
                                context_data_val = (context_data_val << 1) | (value & 1);
                                if (context_data_position === bitsPerChar - 1) {
                                    context_data_position = 0;
                                    context_data.push(getCharFromInt(context_data_val));
                                    context_data_val = 0;
                                } else {
                                    context_data_position++;
                                }
                                value = value >> 1;
                            }
                        } else {
                            value = 1;
                            for (i = 0; i < context_numBits; i++) {
                                context_data_val = (context_data_val << 1) | value;
                                if (context_data_position === bitsPerChar - 1) {
                                    context_data_position = 0;
                                    context_data.push(getCharFromInt(context_data_val));
                                    context_data_val = 0;
                                } else {
                                    context_data_position++;
                                }
                                value = 0;
                            }
                            value = context_w.charCodeAt(0);
                            for (i = 0; i < 16; i++) {
                                context_data_val = (context_data_val << 1) | (value & 1);
                                if (context_data_position === bitsPerChar - 1) {
                                    context_data_position = 0;
                                    context_data.push(getCharFromInt(context_data_val));
                                    context_data_val = 0;
                                } else {
                                    context_data_position++;
                                }
                                value = value >> 1;
                            }
                        }
                        context_enlargeIn--;
                        if (context_enlargeIn === 0) {
                            context_enlargeIn = Math.pow(2, context_numBits);
                            context_numBits++;
                        }
                        delete context_dictionaryToCreate[context_w];
                    } else {
                        value = context_dictionary[context_w];
                        for (i = 0; i < context_numBits; i++) {
                            context_data_val = (context_data_val << 1) | (value & 1);
                            if (context_data_position === bitsPerChar - 1) {
                                context_data_position = 0;
                                context_data.push(getCharFromInt(context_data_val));
                                context_data_val = 0;
                            } else {
                                context_data_position++;
                            }
                            value = value >> 1;
                        }
                    }
                    context_enlargeIn--;
                    if (context_enlargeIn === 0) {
                        context_enlargeIn = Math.pow(2, context_numBits);
                        context_numBits++;
                    }
                    context_dictionary[context_wc] = context_dictSize++;
                    context_w = String(context_c);
                }
            }

            if (context_w !== '') {
                if (Object.prototype.hasOwnProperty.call(context_dictionaryToCreate, context_w)) {
                    if (context_w.charCodeAt(0) < 256) {
                        for (i = 0; i < context_numBits; i++) {
                            context_data_val = (context_data_val << 1);
                            if (context_data_position === bitsPerChar - 1) {
                                context_data_position = 0;
                                context_data.push(getCharFromInt(context_data_val));
                                context_data_val = 0;
                            } else {
                                context_data_position++;
                            }
                        }
                        value = context_w.charCodeAt(0);
                        for (i = 0; i < 8; i++) {
                            context_data_val = (context_data_val << 1) | (value & 1);
                            if (context_data_position === bitsPerChar - 1) {
                                context_data_position = 0;
                                context_data.push(getCharFromInt(context_data_val));
                                context_data_val = 0;
                            } else {
                                context_data_position++;
                            }
                            value = value >> 1;
                        }
                    } else {
                        value = 1;
                        for (i = 0; i < context_numBits; i++) {
                            context_data_val = (context_data_val << 1) | value;
                            if (context_data_position === bitsPerChar - 1) {
                                context_data_position = 0;
                                context_data.push(getCharFromInt(context_data_val));
                                context_data_val = 0;
                            } else {
                                context_data_position++;
                            }
                            value = 0;
                        }
                        value = context_w.charCodeAt(0);
                        for (i = 0; i < 16; i++) {
                            context_data_val = (context_data_val << 1) | (value & 1);
                            if (context_data_position === bitsPerChar - 1) {
                                context_data_position = 0;
                                context_data.push(getCharFromInt(context_data_val));
                                context_data_val = 0;
                            } else {
                                context_data_position++;
                            }
                            value = value >> 1;
                        }
                    }
                    context_enlargeIn--;
                    if (context_enlargeIn === 0) {
                        context_enlargeIn = Math.pow(2, context_numBits);
                        context_numBits++;
                    }
                    delete context_dictionaryToCreate[context_w];
                } else {
                    value = context_dictionary[context_w];
                    for (i = 0; i < context_numBits; i++) {
                        context_data_val = (context_data_val << 1) | (value & 1);
                        if (context_data_position === bitsPerChar - 1) {
                            context_data_position = 0;
                            context_data.push(getCharFromInt(context_data_val));
                            context_data_val = 0;
                        } else {
                            context_data_position++;
                        }
                        value = value >> 1;
                    }
                }
                context_enlargeIn--;
                if (context_enlargeIn === 0) {
                    context_enlargeIn = Math.pow(2, context_numBits);
                    context_numBits++;
                }
            }

            value = 2;
            for (i = 0; i < context_numBits; i++) {
                context_data_val = (context_data_val << 1) | (value & 1);
                if (context_data_position === bitsPerChar - 1) {
                    context_data_position = 0;
                    context_data.push(getCharFromInt(context_data_val));
                    context_data_val = 0;
                } else {
                    context_data_position++;
                }
                value = value >> 1;
            }

            while (true) {
                context_data_val = (context_data_val << 1);
                if (context_data_position === bitsPerChar - 1) {
                    context_data.push(getCharFromInt(context_data_val));
                    break;
                } else {
                    context_data_position++;
                }
            }
            return context_data.join('');
        }

        function _decompress(length, resetValue, getNextValue) {
            const dictionary = [];
            let next;
            let enlargeIn = 4;
            let dictSize = 4;
            let numBits = 3;
            let entry = '';
            const result = [];
            let i, w, bits, resb, maxpower, power, c;
            const data = { val: getNextValue(0), position: resetValue, index: 1 };

            for (i = 0; i < 3; i += 1) {
                dictionary[i] = i;
            }

            bits = 0;
            maxpower = Math.pow(2, 2);
            power = 1;
            while (power !== maxpower) {
                resb = data.val & data.position;
                data.position >>= 1;
                if (data.position === 0) {
                    data.position = resetValue;
                    data.val = getNextValue(data.index++);
                }
                bits |= (resb > 0 ? 1 : 0) * power;
                power <<= 1;
            }

            switch (next = bits) {
                case 0:
                    bits = 0;
                    maxpower = Math.pow(2, 8);
                    power = 1;
                    while (power !== maxpower) {
                        resb = data.val & data.position;
                        data.position >>= 1;
                        if (data.position === 0) {
                            data.position = resetValue;
                            data.val = getNextValue(data.index++);
                        }
                        bits |= (resb > 0 ? 1 : 0) * power;
                        power <<= 1;
                    }
                    c = f(bits);
                    break;
                case 1:
                    bits = 0;
                    maxpower = Math.pow(2, 16);
                    power = 1;
                    while (power !== maxpower) {
                        resb = data.val & data.position;
                        data.position >>= 1;
                        if (data.position === 0) {
                            data.position = resetValue;
                            data.val = getNextValue(data.index++);
                        }
                        bits |= (resb > 0 ? 1 : 0) * power;
                        power <<= 1;
                    }
                    c = f(bits);
                    break;
                case 2:
                    return '';
            }
            dictionary[3] = c;
            w = c;
            result.push(c);
            while (true) {
                if (data.index > length) {
                    return '';
                }

                bits = 0;
                maxpower = Math.pow(2, numBits);
                power = 1;
                while (power !== maxpower) {
                    resb = data.val & data.position;
                    data.position >>= 1;
                    if (data.position === 0) {
                        data.position = resetValue;
                        data.val = getNextValue(data.index++);
                    }
                    bits |= (resb > 0 ? 1 : 0) * power;
                    power <<= 1;
                }

                switch (c = bits) {
                    case 0:
                        bits = 0;
                        maxpower = Math.pow(2, 8);
                        power = 1;
                        while (power !== maxpower) {
                            resb = data.val & data.position;
                            data.position >>= 1;
                            if (data.position === 0) {
                                data.position = resetValue;
                                data.val = getNextValue(data.index++);
                            }
                            bits |= (resb > 0 ? 1 : 0) * power;
                            power <<= 1;
                        }
                        dictionary[dictSize++] = f(bits);
                        c = dictSize - 1;
                        enlargeIn--;
                        break;
                    case 1:
                        bits = 0;
                        maxpower = Math.pow(2, 16);
                        power = 1;
                        while (power !== maxpower) {
                            resb = data.val & data.position;
                            data.position >>= 1;
                            if (data.position === 0) {
                                data.position = resetValue;
                                data.val = getNextValue(data.index++);
                            }
                            bits |= (resb > 0 ? 1 : 0) * power;
                            power <<= 1;
                        }
                        dictionary[dictSize++] = f(bits);
                        c = dictSize - 1;
                        enlargeIn--;
                        break;
                    case 2:
                        return result.join('');
                }

                if (enlargeIn === 0) {
                    enlargeIn = Math.pow(2, numBits);
                    numBits++;
                }

                if (dictionary[c]) {
                    entry = dictionary[c];
                } else {
                    if (c === dictSize) {
                        entry = w + w.charAt(0);
                    } else {
                        return null;
                    }
                }
                result.push(entry);
                dictionary[dictSize++] = w + entry.charAt(0);
                enlargeIn--;
                w = entry;
                if (enlargeIn === 0) {
                    enlargeIn = Math.pow(2, numBits);
                    numBits++;
                }
            }
        }

        return {
            compressToUTF16: function (input) {
                if (input == null) return '';
                return _compress(input, 15, function (a) { return f(a + 32); }) + ' ';
            },
            decompressFromUTF16: function (compressed) {
                if (compressed == null) return '';
                if (compressed === '') return null;
                return _decompress(compressed.length, 16384, function (index) {
                    return compressed.charCodeAt(index) - 32;
                });
            }
        };
    })();

    // =========================================================================
    // 2. 輔助函式：解析/壓縮、舊資料轉換、補回紀錄
    // =========================================================================
    function decodeStoredJSON(raw, fallback) {
        if (!raw) return fallback;
        try {
            if (typeof raw === 'string' && raw.startsWith(LZ_PREFIX)) {
                const decompressed = LZString.decompressFromUTF16(raw.slice(LZ_PREFIX.length));
                return decompressed ? JSON.parse(decompressed) : fallback;
            }
            return JSON.parse(raw);
        } catch (e) {
            console.error('解析儲存資料失敗:', e);
            return fallback;
        }
    }

    function encodeForLocalStorage(data) {
        const json = JSON.stringify(data);
        const compressed = LZ_PREFIX + LZString.compressToUTF16(json);
        return compressed.length < json.length ? compressed : json;
    }

    function convertLegacyEmotionRecords(oldRecords) {
        if (!Array.isArray(oldRecords) || oldRecords.length === 0) return [];
        return oldRecords.map((old, idx) => {
            let hasAbc = false;
            let abcData = null;
            if (old.abcItems && old.abcItems.length > 0) {
                hasAbc = true;
                const oldAbc = old.abcItems[0];
                abcData = {
                    abcTime: oldAbc.time || '',
                    behaviorCategory: [],
                    antecedentType: '立即',
                    antecedentDesc: oldAbc.a || '',
                    precursorDesc: '',
                    behaviorDesc: oldAbc.b || '',
                    duration: '',
                    intensity: '中度',
                    handlingMethod: [],
                    result: oldAbc.c || '',
                    functionGain: [],
                    functionEscape: []
                };
            }
            return {
                id: old.id || (Date.now() + idx),
                serviceTarget: old.serviceTarget || '未填寫',
                recorder: '系統轉移',
                date: old.date || '',
                timeSlot: old.timeSlot || '',
                location: old.location || '',
                emotion: old.emotion || '未填寫',
                observed: old.observed || [],
                screamCount: old.screamCount || '0',
                className: old.className || '',
                morningSit: '-', morningPart: '-', morningInteract: '-',
                afternoonSit: '-', afternoonPart: '-', afternoonInteract: '-',
                strategy: old.strategy || [],
                effect: old.effect || '',
                todayNote: old.todayNote || '',
                tomorrowNote: old.tomorrowNote || '',
                hasAbc: hasAbc,
                abcData: abcData,
                timestamp: old.timestamp || new Date().toLocaleString()
            };
        });
    }

    function mergeById(baseList, incomingList) {
        const map = new Map();
        (baseList || []).forEach(item => {
            if (item && item.id != null) map.set(String(item.id), item);
        });
        (incomingList || []).forEach(item => {
            if (item && item.id != null && !map.has(String(item.id))) {
                map.set(String(item.id), item);
            }
        });
        return Array.from(map.values());
    }

    function getRestoredLinZhixianRecord() {
        return {
            id: 1793072000000,
            serviceTarget: '林芷嫻',
            recorder: '許芳敏',
            date: '2026-10-27',
            timeSlot: '下午',
            location: '作業區',
            emotion: '非常不穩定',
            observed: ['情緒起伏大', '無法坐定', '干擾同學'],
            screamCount: '0',
            className: '',
            morningSit: '', morningPart: '', morningInteract: '',
            afternoonSit: '常起身', afternoonPart: '部分', afternoonInteract: '需介入',
            strategy: ['口頭安撫', '聯絡督導'],
            effect: '部分有效',
            todayNote: '行為具明顯升級趨勢：因社工通話無法立即回應，個案在 13:30–15:00 間先後主動拿取剪刀置於電話旁、持美工刀貼近社工腰部，最後以膠帶接近嘴部戲弄並持美工刀戳社工背部數次。\n個案具備工具操作能力且為預謀性前往特定位置取用，已對支持者造成人身安全威脅。經教保員即時介入制止、收繳工具並會談後，個案表示知錯並願道歉。',
            tomorrowNote: '利器管制：活動室內的剪刀、美工刀、螺絲起子、膠帶等危險物品全面集中上鎖保管，嚴禁個案自行拿取。\n情境預警防範：支持者接聽公務電話或與他人單獨談話時，另一位支持者需隨時保持視線監控，避免個案因「注意力未獲即時回應」再次引發衝動或控制行為。\n主管與外督呈報：依本事件分析報告提請主管核定四層安全防護方案（監視器、緊急求救鈴、利器管理等），並列入外督會議研討。',
            hasAbc: true,
            abcData: {
                abcTime: '13:30',
                behaviorCategory: [
                    'A: 人身攻擊／危險物品威脅',
                    'B: 干擾行為',
                    'C: 拒絕等待'
                ],
                antecedentType: '立即',
                antecedentDesc: '支持者（社工）正忙於公務電話通話中，注意力轉移，無法立即中斷通話回應其需求；支持者當時以圖卡與眼神示意暫時無法回應、需等待',
                precursorDesc: '於支持者周遭徘徊走動、主動前往特定位置取用剪刀置於電話旁試探，見支持者未放下電話後，再次走動取用美工刀，神情固著並持續注視支持者反應。',
                behaviorDesc: '行為分三階段升級：13:30 持剪刀放置於支持者電話旁。 14:00 持美工刀放置於支持者背後近腰部處。 14:30 持膠帶靠近支持者嘴部戲弄試圖阻止其說話，隨後持美工刀戳支持者背部數次。',
                duration: '90分鐘',
                intensity: '重度',
                handlingMethod: [
                    '制止行為',
                    '要求道歉/賠償',
                    '隔離',
                    '其它 (☑ 制止行為（教保員發現後立即介入制止並收繳工具） 其他:有聯絡行為團隊，但因不符收案標準，故無法收案)'
                ],
                result: '繼續行為',
                functionGain: ['外在:引人注意'],
                functionEscape: []
            },
            timestamp: '2026/10/27 下午12:53:00'
        };
    }

    // =========================================================================
    // 3. IndexedDB 封裝
    // =========================================================================
    function openIndexedDB() {
        return new Promise((resolve, reject) => {
            if (typeof indexedDB === 'undefined') {
                return reject(new Error('IndexedDB not supported'));
            }
            let req;
            try {
                req = indexedDB.open(DB_NAME, DB_VERSION);
            } catch (e) {
                return reject(e);
            }
            req.onupgradeneeded = (e) => {
                const db = e.target.result;
                if (!db.objectStoreNames.contains(STORE_NAME)) {
                    db.createObjectStore(STORE_NAME, { keyPath: 'key' });
                }
            };
            req.onsuccess = (e) => resolve(e.target.result);
            req.onerror = (e) => reject(e.target.error || new Error('IndexedDB open failed'));
        });
    }

    function idbGet(db, key) {
        return new Promise((resolve, reject) => {
            const tx = db.transaction(STORE_NAME, 'readonly');
            const store = tx.objectStore(STORE_NAME);
            const req = store.get(key);
            req.onsuccess = () => resolve(req.result ? req.result.value : undefined);
            req.onerror = () => reject(req.error);
        });
    }

    function idbPut(db, key, value) {
        return new Promise((resolve, reject) => {
            const tx = db.transaction(STORE_NAME, 'readwrite');
            const store = tx.objectStore(STORE_NAME);
            const req = store.put({ key, value });
            req.onsuccess = () => resolve();
            req.onerror = () => reject(req.error);
        });
    }

    // =========================================================================
    // 4. AppStorage 核心
    // =========================================================================
    let _initPromise = null;
    let _mode = 'localStorage'; // 'server' | 'indexeddb' | 'localStorage'
    let _db = null;
    let _serverDataFile = '';

    async function probeServerMode() {
        if (typeof window === 'undefined') return false;
        if (window.location.protocol !== 'http:' && window.location.protocol !== 'https:') {
            return false;
        }
        try {
            const controller = new AbortController();
            const timer = setTimeout(() => controller.abort(), 1500);
            const res = await fetch('/api/health', { cache: 'no-store', signal: controller.signal });
            clearTimeout(timer);
            if (!res.ok) return false;
            const json = await res.json();
            if (json && json.ok && json.mode === 'local-file-server') {
                _serverDataFile = json.dataFile || 'data/database.json';
                return true;
            }
        } catch (e) {
            return false;
        }
        return false;
    }

    async function probeIndexedDBMode() {
        try {
            const db = await openIndexedDB();
            const probeVal = 'ok_' + Date.now();
            await idbPut(db, '_probe', probeVal);
            const readBack = await idbGet(db, '_probe');
            if (readBack === probeVal) {
                _db = db;
                return true;
            }
        } catch (e) {
            console.warn('IndexedDB 無法在此環境啟用，將自動降級：', e.message || e);
        }
        return false;
    }

    async function rawGet(key, fallback) {
        if (_mode === 'server') {
            const res = await fetch('/api/data', { cache: 'no-store' });
            if (!res.ok) throw new Error('無法讀取本機資料庫伺服器');
            const all = await res.json();
            return key in all ? all[key] : fallback;
        }
        if (_mode === 'indexeddb') {
            const val = await idbGet(_db, key);
            return val !== undefined ? val : fallback;
        }
        const raw = localStorage.getItem(key);
        if (raw === null) return fallback;
        return decodeStoredJSON(raw, fallback);
    }

    async function rawSet(key, value) {
        if (_mode === 'server') {
            const res = await fetch('/api/data', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ key, value })
            });
            if (!res.ok) {
                const errText = await res.text();
                throw new Error('本機檔案寫入失敗：' + errText);
            }
            return;
        }
        if (_mode === 'indexeddb') {
            await idbPut(_db, key, value);
            return;
        }
        // localStorage 壓縮寫入
        const encoded = encodeForLocalStorage(value);
        try {
            localStorage.setItem(key, encoded);
        } catch (e) {
            // 嘗試先清掉本工具的草稿暫存再重試一次
            try {
                localStorage.removeItem('comprehensiveRecordDraft_v1');
                localStorage.setItem(key, encoded);
            } catch (err2) {
                const quotaErr = new Error(err2.message || '瀏覽器儲存空間已滿');
                quotaErr.code = 'QUOTA_EXCEEDED';
                throw quotaErr;
            }
        }
    }

    async function runMigrationsAndRestore() {
        // 1. IndexedDB 首次自動從 localStorage 轉移（不刪除舊 localStorage，避免任何風險）
        if (_mode === 'indexeddb') {
            const migrated = await idbGet(_db, '_meta_migrated_v1');
            if (!migrated) {
                let comp = (await idbGet(_db, 'comprehensiveRecords')) || [];
                let assess = (await idbGet(_db, 'assessmentRecords')) || [];
                const lsComp = decodeStoredJSON(localStorage.getItem('comprehensiveRecords'), []);
                const lsOld = convertLegacyEmotionRecords(decodeStoredJSON(localStorage.getItem('emotionRecords'), []));
                const lsAssess = decodeStoredJSON(localStorage.getItem('assessmentRecords'), []);

                comp = mergeById(comp, lsComp);
                comp = mergeById(comp, lsOld);
                assess = mergeById(assess, lsAssess);

                await idbPut(_db, 'comprehensiveRecords', comp);
                await idbPut(_db, 'assessmentRecords', assess);

                const lsKey = localStorage.getItem('geminiApiKey');
                if (lsKey) {
                    const existingKey = await idbGet(_db, 'geminiApiKey');
                    if (!existingKey) await idbPut(_db, 'geminiApiKey', lsKey);
                }
                await idbPut(_db, '_meta_migrated_v1', true);
            }

            const migratedObs = await idbGet(_db, '_meta_migrated_obs_v1');
            if (!migratedObs) {
                let obs = (await idbGet(_db, 'serviceObservationRecords')) || [];
                const lsObs = decodeStoredJSON(localStorage.getItem('serviceObservationRecords'), []);
                obs = mergeById(obs, lsObs);
                await idbPut(_db, 'serviceObservationRecords', obs);
                await idbPut(_db, '_meta_migrated_obs_v1', true);
            }
        }

        // 2. localStorage 模式下，若尚有舊版 emotionRecords，轉移並移除舊 key 釋放空間
        if (_mode === 'localStorage') {
            const oldRaw = localStorage.getItem('emotionRecords');
            if (oldRaw) {
                const oldRecords = decodeStoredJSON(oldRaw, []);
                if (oldRecords.length > 0) {
                    const current = await rawGet('comprehensiveRecords', []);
                    const merged = mergeById(current, convertLegacyEmotionRecords(oldRecords));
                    try {
                        await rawSet('comprehensiveRecords', merged);
                        localStorage.removeItem('emotionRecords');
                    } catch (e) {
                        console.warn('舊資料轉移時空間不足:', e);
                    }
                }
            }
        }

        // 3. 補回 2026-10-27 林芷嫻綜合紀錄（僅執行一次）
        const restoreFlagKey = 'restored_lin_zhixian_20261027_v2';
        let alreadyRestored = false;
        if (_mode === 'server') {
            const meta = await rawGet('meta', {});
            alreadyRestored = Boolean(meta && meta[restoreFlagKey]);
        } else if (_mode === 'indexeddb') {
            alreadyRestored = Boolean(await idbGet(_db, restoreFlagKey)) || Boolean(localStorage.getItem(restoreFlagKey));
        } else {
            alreadyRestored = Boolean(localStorage.getItem(restoreFlagKey));
        }

        if (!alreadyRestored) {
            try {
                const current = await rawGet('comprehensiveRecords', []);
                const fullRecord = getRestoredLinZhixianRecord();
                const idx = current.findIndex(r => String(r.id) === String(fullRecord.id));
                if (idx !== -1) {
                    current[idx] = fullRecord;
                } else {
                    current.push(fullRecord);
                }
                await rawSet('comprehensiveRecords', current);
                if (_mode === 'server') {
                    const meta = await rawGet('meta', {});
                    meta[restoreFlagKey] = true;
                    await rawSet('meta', meta);
                } else if (_mode === 'indexeddb') {
                    await idbPut(_db, restoreFlagKey, true);
                } else {
                    localStorage.setItem(restoreFlagKey, 'true');
                }
            } catch (e) {
                console.warn('補回預設紀錄時略過（空間不足）:', e);
            }
        }
    }

    async function init() {
        if (_initPromise) return _initPromise;
        _initPromise = (async () => {
            if (await probeServerMode()) {
                _mode = 'server';
            } else if (await probeIndexedDBMode()) {
                _mode = 'indexeddb';
            } else {
                _mode = 'localStorage';
            }
            await runMigrationsAndRestore();
            return _mode;
        })();
        return _initPromise;
    }

    // =========================================================================
    // 5. localStorage 空間診斷工具（協助使用者找出是哪個工具吃光 5MB）
    // =========================================================================
    function inspectLocalStorage() {
        const items = [];
        let totalChars = 0;
        try {
            for (let i = 0; i < localStorage.length; i++) {
                const key = localStorage.key(i);
                const val = localStorage.getItem(key) || '';
                const chars = key.length + val.length;
                const bytes = chars * 2; // UTF-16
                totalChars += chars;
                items.push({
                    key,
                    chars,
                    bytes,
                    kb: +(bytes / 1024).toFixed(1),
                    isOwn: OWN_LOCAL_KEYS.has(key),
                    isCompressed: val.startsWith(LZ_PREFIX)
                });
            }
        } catch (e) {
            console.error('無法讀取 localStorage:', e);
        }
        items.sort((a, b) => b.bytes - a.bytes);
        const totalBytes = totalChars * 2;
        const limitBytes = 5 * 1024 * 1024; // 常見 5MB 顯示基準（Chromium 實際多為 5MB~10MB）
        return {
            items,
            totalBytes,
            totalKB: +(totalBytes / 1024).toFixed(1),
            totalMB: +(totalBytes / (1024 * 1024)).toFixed(2),
            limitMB: 5,
            percent: Math.min(100, Math.round((totalBytes / limitBytes) * 100))
        };
    }

    function downloadJSON(data, filename) {
        const text = typeof data === 'string' ? data : JSON.stringify(data, null, 2);
        const blob = new Blob([text], { type: 'application/json;charset=utf-8' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = filename;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        setTimeout(() => URL.revokeObjectURL(url), 1000);
    }

    const AppStorage = {
        LZString,
        init,

        async getMode() {
            await init();
            return _mode;
        },

        async getComprehensiveRecords() {
            await init();
            const list = await rawGet('comprehensiveRecords', []);
            return Array.isArray(list) ? list : [];
        },

        async saveComprehensiveRecords(records) {
            await init();
            await rawSet('comprehensiveRecords', records);
        },

        async getAssessmentRecords() {
            await init();
            const list = await rawGet('assessmentRecords', []);
            return Array.isArray(list) ? list : [];
        },

        async saveAssessmentRecords(records) {
            await init();
            await rawSet('assessmentRecords', records);
        },

        async getServiceObservationRecords() {
            await init();
            const list = await rawGet('serviceObservationRecords', []);
            return Array.isArray(list) ? list : [];
        },

        async saveServiceObservationRecords(records) {
            await init();
            await rawSet('serviceObservationRecords', records);
        },

        async getSetting(key, fallback = '') {
            await init();
            if (_mode === 'server') {
                const settings = await rawGet('settings', {});
                return (settings && key in settings) ? settings[key] : (localStorage.getItem(key) || fallback);
            }
            if (_mode === 'indexeddb') {
                const val = await idbGet(_db, 'setting_' + key);
                if (val !== undefined) return val;
                return localStorage.getItem(key) || fallback;
            }
            return localStorage.getItem(key) || fallback;
        },

        async saveSetting(key, value) {
            await init();
            if (_mode === 'server') {
                const settings = await rawGet('settings', {});
                settings[key] = value;
                await rawSet('settings', settings);
                return;
            }
            if (_mode === 'indexeddb') {
                await idbPut(_db, 'setting_' + key, value);
                try { localStorage.setItem(key, value); } catch (e) {}
                return;
            }
            localStorage.setItem(key, value);
        },

        async getStatusSummary() {
            await init();
            const comp = await this.getComprehensiveRecords();
            const assess = await this.getAssessmentRecords();
            const obs = await this.getServiceObservationRecords();
            const lsInfo = inspectLocalStorage();

            let label = '';
            let capacityText = '';
            let isUnlimited = false;
            if (_mode === 'server') {
                label = '本機硬碟資料庫 (' + _serverDataFile + ')';
                capacityText = '硬碟空間（可輕鬆儲存 100 筆以上至數萬筆，永不擔心已滿）';
                isUnlimited = true;
            } else if (_mode === 'indexeddb') {
                label = '瀏覽器大容量資料庫 (IndexedDB)';
                capacityText = '數百 MB 以上（可輕鬆儲存 100 筆以上至上萬筆）';
                isUnlimited = true;
            } else {
                label = '瀏覽器壓縮儲存 (localStorage)';
                capacityText = `已用約 ${lsInfo.totalMB} MB / 5 MB（已啟用自動壓縮）`;
                isUnlimited = false;
            }

            return {
                mode: _mode,
                label,
                capacityText,
                isUnlimited,
                comprehensiveCount: comp.length,
                assessmentCount: assess.length,
                serviceObservationCount: obs.length,
                localStorage: lsInfo
            };
        },

        async exportAllBackup() {
            await init();
            const comp = await this.getComprehensiveRecords();
            const assess = await this.getAssessmentRecords();
            const obs = await this.getServiceObservationRecords();
            const backup = {
                app: '瑞翔社區日間作業所-情緒行為動機分析與紀錄表',
                version: 3,
                exportedAt: new Date().toISOString(),
                comprehensiveRecords: comp,
                assessmentRecords: assess,
                serviceObservationRecords: obs
            };
            const dateStr = new Date().toISOString().split('T')[0];
            downloadJSON(backup, `瑞翔紀錄庫完整備份_${dateStr}.json`);
            return backup;
        },

        async importBackup(jsonText, overwrite = false) {
            await init();
            const parsed = JSON.parse(jsonText);
            let incomingComp = [];
            let incomingAssess = [];
            let incomingObs = [];

            if (Array.isArray(parsed)) {
                // 允許匯入純陣列（視為綜合紀錄、評估表或服務觀察紀錄）
                if (parsed.length > 0 && parsed[0].trialStartDate) {
                    incomingAssess = parsed;
                } else if (parsed.length > 0 && (Array.isArray(parsed[0].dailyItems) || Array.isArray(parsed[0].peerItems))) {
                    incomingObs = parsed;
                } else {
                    incomingComp = parsed;
                }
            } else if (parsed && typeof parsed === 'object') {
                if (Array.isArray(parsed.comprehensiveRecords)) incomingComp = parsed.comprehensiveRecords;
                if (Array.isArray(parsed.assessmentRecords)) incomingAssess = parsed.assessmentRecords;
                if (Array.isArray(parsed.serviceObservationRecords)) incomingObs = parsed.serviceObservationRecords;
                if (Array.isArray(parsed.records)) incomingComp = parsed.records;
            } else {
                throw new Error('無法辨識的備份檔格式');
            }

            const existingComp = overwrite ? [] : await this.getComprehensiveRecords();
            const existingAssess = overwrite ? [] : await this.getAssessmentRecords();
            const existingObs = overwrite ? [] : await this.getServiceObservationRecords();

            const finalComp = mergeById(existingComp, incomingComp);
            const finalAssess = mergeById(existingAssess, incomingAssess);
            const finalObs = mergeById(existingObs, incomingObs);

            await this.saveComprehensiveRecords(finalComp);
            await this.saveAssessmentRecords(finalAssess);
            await this.saveServiceObservationRecords(finalObs);

            return {
                addedComprehensive: finalComp.length - existingComp.length,
                totalComprehensive: finalComp.length,
                addedAssessment: finalAssess.length - existingAssess.length,
                totalAssessment: finalAssess.length,
                addedServiceObservation: finalObs.length - existingObs.length,
                totalServiceObservation: finalObs.length
            };
        },

        inspectLocalStorage,
        downloadJSON
    };

    if (typeof module !== 'undefined' && module.exports) {
        module.exports = AppStorage;
    } else {
        global.AppStorage = AppStorage;
    }
})(typeof window !== 'undefined' ? window : globalThis);
