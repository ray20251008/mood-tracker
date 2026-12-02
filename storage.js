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
        'restored_lin_zhixian_20261027_v2',
        'seeded_obs_20261123_24_v1'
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

        // 4. 匯入 2026-11-23～11-24 五位服務使用者之服務觀察紀錄（僅執行一次，不覆蓋既有編輯）
        const obsSeedFlagKey = 'seeded_obs_20261123_24_v1';
        let alreadySeededObs = false;
        if (_mode === 'server') {
            const meta = await rawGet('meta', {});
            alreadySeededObs = Boolean(meta && meta[obsSeedFlagKey]);
        } else if (_mode === 'indexeddb') {
            alreadySeededObs = Boolean(await idbGet(_db, obsSeedFlagKey)) || Boolean(localStorage.getItem(obsSeedFlagKey));
        } else {
            alreadySeededObs = Boolean(localStorage.getItem(obsSeedFlagKey));
        }

        if (!alreadySeededObs) {
            try {
                const currentObs = await rawGet('serviceObservationRecords', []);
                const seededObs = getSeededObs20261123Records();
                const mergedObs = mergeById(currentObs, seededObs);
                await rawSet('serviceObservationRecords', mergedObs);
                if (_mode === 'server') {
                    const meta = await rawGet('meta', {});
                    meta[obsSeedFlagKey] = true;
                    await rawSet('meta', meta);
                } else if (_mode === 'indexeddb') {
                    await idbPut(_db, obsSeedFlagKey, true);
                } else {
                    localStorage.setItem(obsSeedFlagKey, 'true');
                }
            } catch (e) {
                console.warn('匯入 11/23-24 服務觀察紀錄時略過:', e);
            }
        }
    }

    function getSeededObs20261123Records() {
        const privacyNote = '本紀錄中其他服務使用者一律以代號（○）呈現。';
        const unitName = '瑞翔社區日間作業所';
        const updatedAt = '2026/12/2';
        return [
            {
                id: 20261124001,
                serviceTarget: '高齊',
                recorder: '',
                periodStart: '2026-11-23',
                periodEnd: '2026-11-24',
                unitName,
                privacyNote,
                manualAbcIndex: '11/24（二）11:00 主訴不舒服頭痛感到生氣，將玩偶大力丟向宇○約4-5次（支持者帶至玻璃屋）、拿餐具時撞向芷○（自認在跟芷○玩），並向宇○說「去死／要殺死」等言語；後續自行道歉但宇○不接受，支持者尊重雙方意願（細節詳見情緒行為紀錄表）',
                dailyItems: [
                    {
                        dateSlot: '11/23 上午',
                        domain: '作業參與',
                        tag: '優勢維持',
                        fact: '金紙作業活動中能穩定參與整體作業。',
                        note: ''
                    },
                    {
                        dateSlot: '11/23 上午',
                        domain: '清潔／責任分工',
                        tag: '優勢維持',
                        fact: '支持者請高齊前往廚房確認清潔情形，能正確回報宇○已完成廚房地板拖拭。',
                        note: ''
                    },
                    {
                        dateSlot: '11/23 中午',
                        domain: '物品與個人界線',
                        tag: '需日常引導',
                        fact: '書寫過程中寫到芷○的名字，發現芷○欲拿取紙張時將紙張放置於身後；芷○隨後從身後取走紙張，支持者向芷○說明紙張為高齊所有並請其歸還。',
                        note: '協助雙方練習事前口語詢問與表達不想借的方式'
                    },
                    {
                        dateSlot: '11/23 下午',
                        domain: '班會／團體參與',
                        tag: '進步亮點',
                        fact: '班會時間能主動回應支持者的敘述與提問；聯絡簿書寫時間今日仍能穩定主動要求書寫作業。',
                        note: ''
                    }
                ],
                peerItems: [
                    {
                        peerName: '宇○',
                        relationType: '正向連結',
                        fact: '平時互動多為共同操作計時器、擦乳液及口語聊天。',
                        strategy: '未來可發展一些共同興趣；11/24 衝突後待宇○情緒平復，可作為逐步修復關係的基礎。'
                    },
                    {
                        peerName: '祐○',
                        relationType: '界線磨合',
                        fact: '互動時較常提醒祐○避免使用特定用語，或在祐○未依照其期待回應的情況進行制止。',
                        strategy: '利用此情境作為表達自己不舒服跟尊重他人發表意見的機會教育（例如：「我可以表達不舒服，但祐○也有說話的權利」）。'
                    },
                    {
                        peerName: '芷○',
                        relationType: '界線磨合',
                        fact: '11/23 發生書寫紙張被取走事件；11/24 拿餐具時撞向芷○，認為自己是在跟芷○玩。',
                        strategy: '持續提醒肢體與物品界線，區分開玩笑與身體碰撞之差異。'
                    }
                ],
                healthContext: '11/24 上午 11 點主訴身體不舒服、頭痛，煩躁感與情緒反應較平常明顯升高。',
                summaryAnalysis: '高齊日常作業、班會主動回應與聯絡簿書寫皆具良好穩定度，亦能協助確認環境清潔並與宇○維持日常正向互動；11/24 之衝突與生理頭痛不適高度相關，且在尊重同儕表達與肢體／物品界線方面仍需持續練習口語替代策略。',
                longTermStrategy: '1. 人際與界線機會教育：結合與祐○、芷○之日常互動，練習表達不舒服同時尊重他人發言權與身體界線。\n2. 生理不適預警：建立頭痛或不舒服時主動向支持者告知、先移至安靜空間休息之流程。\n3. 優勢延伸：以共同操作計時器、聊天等互動為起點，協助與宇○發展更多共同興趣。',
                notifyStatus: ['已在情緒表通報'],
                socialWorkerName: '',
                directorName: '',
                updatedAt
            },
            {
                id: 20261124002,
                serviceTarget: '育萱',
                recorder: '',
                periodStart: '2026-11-23',
                periodEnd: '2026-11-24',
                unitName,
                privacyNote,
                manualAbcIndex: '11/23 上午打掃時間因未看見宇○拖廚房地板而大聲斥責並三度叫喊；11/24 作業活動前因認為宇○拿出自己盒子而將桌上金紙摔於地面，支持者請其收拾並體驗拼回感受，育萱表示不好受並多次練習溝通方式（細節詳見情緒行為紀錄表）',
                dailyItems: [
                    {
                        dateSlot: '11/23 上午',
                        domain: '作業參與',
                        tag: '進步亮點',
                        fact: '金紙作業技能有所提升，作業成品需調整的數量較先前明顯降低。',
                        note: ''
                    },
                    {
                        dateSlot: '11/23 上午',
                        domain: '清潔／責任分工',
                        tag: '需日常引導',
                        fact: '打掃後未看見宇○至廚房拖地，直接對宇○大聲斥責；支持者請其至一旁拿捏捏球調節情緒，過程中仍三度走回宇○面前大聲叫喊。詢問時能口頭回答應向支持者或同儕說明，但實際行為尚未能套用。',
                        note: '當下建議直接環境隔離避免重返衝突現場；高○事後確認宇○已完成廚房拖拭'
                    },
                    {
                        dateSlot: '11/23 上午',
                        domain: '物品與個人界線',
                        tag: '需日常引導',
                        fact: '後續情緒反應持續至掃地期間，未適當向芷○表達需打掃，直接於芷○座位附近清掃，過程中掃把碰撞到芷○。',
                        note: '需確認情緒完全穩定後再讓其繼續動作，避免情緒延宕波及同儕'
                    },
                    {
                        dateSlot: '11/23 下午',
                        domain: '班會／團體參與',
                        tag: '優勢維持',
                        fact: '班會時間能主動回應支持者的敘述與提問。',
                        note: ''
                    },
                    {
                        dateSlot: '11/24 上午',
                        domain: '作業參與',
                        tag: '需日常引導',
                        fact: '作業活動前認為宇○將自己盒子拿出而感到生氣，將桌上金紙摔於地面；後續支持者請育萱收拾並體驗將金紙拼回之感受，育萱表示不好受，並多次練習如何溝通及說哪些話。',
                        note: '透過自然後果體驗同理感受，持續強化溝通替代語句'
                    }
                ],
                peerItems: [
                    {
                        peerName: '祐○',
                        relationType: '正向連結',
                        fact: '互動較為頻繁，會提醒祐○不要刺激高○；午餐時間曾主動詢問祐○是否願意一起觀看平板，班會中亦以手部動作與祐○互動。',
                        strategy: '肯定主動關心同儕的表現，同時引導觀察並尊重祐○的回應與意願。'
                    },
                    {
                        peerName: '宇○',
                        relationType: '界線磨合',
                        fact: '11/23 因未看見宇○拖廚房地板而大聲斥責叫喊；11/24 因認為宇○拿出自己盒子而摔金紙。',
                        strategy: '練習「先確認事實再表達」，避免將主觀未見等同於事實，遇到疑問先向支持者查證。'
                    },
                    {
                        peerName: '芷○',
                        relationType: '需引導協助',
                        fact: '11/23 情緒延宕期間未先告知即於芷○座位旁掃地，掃把不慎碰撞到芷○。',
                        strategy: '建立情緒穩定後再行動及清掃前先口頭提醒同儕借過之習慣。'
                    }
                ],
                healthContext: '11/23 與 11/24 皆在「覺得不公平／誤認同儕未完成或動用物品」時快速情緒高張，且有情緒延宕情形。',
                summaryAnalysis: '育萱金紙作業品質明顯進步，班會參與積極，亦具備認知理解能力（口頭能說出合宜溝通方式）；惟實務上常將「自己所見」等同於事實，情緒高張時仍未能將所知套用於實際情境，需透過環境隔離與反覆情境演練協助轉化。',
                longTermStrategy: '1. 事實確認與情境訓練：針對「看到同儕似乎沒打掃時」、「覺得不公平時」、「有情緒時如何暫停互動」進行多次情境演練。\n2. 衝突即時環境隔離：出現叫喊時直接協助移離現場，待情緒完全穩定後再恢復活動，避免情緒延宕。\n3. 溝通語句練習：延續 11/24 整理金紙後的同理經驗，持續練習具體的口語溝通句型。',
                notifyStatus: ['已在情緒表通報'],
                socialWorkerName: '',
                directorName: '',
                updatedAt
            },
            {
                id: 20261124003,
                serviceTarget: '芷嫻',
                recorder: '',
                periodStart: '2026-11-23',
                periodEnd: '2026-11-24',
                unitName,
                privacyNote,
                manualAbcIndex: '11/23 掃地時遭情緒延宕之育○掃把碰撞；11/24 11:00 拿餐具時遭情緒不穩的高○碰撞（高○自認是在跟芷嫻玩；詳見情緒行為紀錄表）。',
                dailyItems: [
                    {
                        dateSlot: '11/23 上午',
                        domain: '作業參與',
                        tag: '需日常引導',
                        fact: '今日金紙作業品質較不穩定，多疊金紙因排列高低落差過大需重新調整；經支持者檢查退回後，仍會自己穩定調整整理。',
                        note: '可能歸因於期待工作速度提升而忽略品質，退回時能穩定調整的態度值得肯定'
                    },
                    {
                        dateSlot: '11/23 中午',
                        domain: '物品與個人界線',
                        tag: '需日常引導',
                        fact: '見高○書寫自己名字並將紙張置於身後，仍從高○身後取走該紙張；支持者向芷嫻說明紙張為高○所有並請其歸還。',
                        note: '在事前詢問及尊重他人界線之知能較不足，未來需持續提醒並持續以正增強協助'
                    },
                    {
                        dateSlot: '11/23 午餐',
                        domain: '生活自理',
                        tag: '進步亮點',
                        fact: '午餐時未立刻用餐而是趴於桌面哭泣，宇○拿面紙放於桌面；支持者考量芷嫻能自行表達需求，先觀察未介入，芷嫻哭完後自行繼續用餐。',
                        note: '避免過度介入強化以哭泣尋求關注的行為，觀察其能自我平復並回歸用餐'
                    },
                    {
                        dateSlot: '11/23 下午',
                        domain: '班會／團體參與',
                        tag: '優勢維持',
                        fact: '能參與班會活動中的選擇，並於觀察到祐○、宇○及育○互動時出現笑容（對育○以手部動作與祐○互動反應較明顯）。',
                        note: ''
                    },
                    {
                        dateSlot: '11/23 下午',
                        domain: '生活自理',
                        tag: '進步亮點',
                        fact: '聯絡簿書寫時間已逐漸建立「先整理個人物品，再提出使用平板需求」的日常流程。',
                        note: ''
                    }
                ],
                peerItems: [
                    {
                        peerName: '宇○',
                        relationType: '正向連結',
                        fact: '會主動向宇○提出協助需求，宇○在芷嫻需要時亦會主動幫忙（如搬運金紙、午餐哭泣時遞上面紙），兩人具良好互助互動。',
                        strategy: '未來可觀察並安排兩人合作的機會，延續正向互助關係。'
                    },
                    {
                        peerName: '高○',
                        relationType: '界線磨合',
                        fact: '11/23 未先詢問即從高○身後取走書寫紙張；11/24 拿餐具時被高○碰撞。',
                        strategy: '持續提醒拿取他人物品前需先口語詢問，並於受到碰撞時協助練習表達不舒服。'
                    }
                ],
                healthContext: '11/23 午餐前有短暫趴桌哭泣情形，哭完後可自行平復用餐。',
                summaryAnalysis: '芷嫻面對作業退回能保持穩定情緒自行修正，亦已逐步建立整理物品後再請求使用平板之日常常規，並能與宇○進行主動求助與互助；主要待強化之處為作業速度與品質的平衡，以及拿取他人物品前的口語詢問與人際界線認知。',
                longTermStrategy: '1. 界線與正增強提醒：持續提醒「拿別人的東西前要先問」，搭配即時正增強鞏固尊重他人界線的行為。\n2. 情緒與需求表達：維持不過度介入哭泣之原則，鼓勵芷嫻有需要或不舒服時直接表達需求。\n3. 品質兼顧與同儕合作：鼓勵作業放慢步調顧及整齊度，並逐步創造與宇○合作任務的機會。',
                notifyStatus: ['不需通報'],
                socialWorkerName: '',
                directorName: '',
                updatedAt
            },
            {
                id: 20261124004,
                serviceTarget: '祐豪',
                recorder: '',
                periodStart: '2026-11-23',
                periodEnd: '2026-11-23',
                unitName,
                privacyNote,
                manualAbcIndex: '',
                dailyItems: [
                    {
                        dateSlot: '11/23 上午',
                        domain: '作業參與',
                        tag: '進步亮點',
                        fact: '金紙作業品質較不穩定，多疊金紙因排列高低落差過大被支持者退回重整；後續祐豪主動選擇使用直尺協助調整金紙排列。',
                        note: '表示祐豪可以自己尋找方法去解決問題，值得肯定'
                    },
                    {
                        dateSlot: '11/23 下午',
                        domain: '班會／團體參與',
                        tag: '需日常引導',
                        fact: '班會回應支持者提問時需要較多思考時間，過程中宇○會主動提示回答；聯絡簿時間由宇○協助選擇當日菜單。',
                        note: '給予足夠思考與等待時間，鼓勵自行表達'
                    }
                ],
                peerItems: [
                    {
                        peerName: '育○',
                        relationType: '需引導協助',
                        fact: '互動較為頻繁，育○會提醒祐豪不要刺激高○，午餐時間也曾主動詢問是否願意一起觀看平板；祐豪多未明確回應邀請，部分時候以笑或摸頭回應。',
                        strategy: '可使祐豪練習學會拒絕他人或清楚表達自己的意見（要／不要）。'
                    },
                    {
                        peerName: '高○',
                        relationType: '界線磨合',
                        fact: '互動時高○較常提醒祐豪避免使用特定用語，或在祐豪未依照其期待回應時進行制止。',
                        strategy: '支持祐豪平等發表意見的權利，協助雙方練習互相尊重的溝通方式。'
                    },
                    {
                        peerName: '宇○',
                        relationType: '界線磨合',
                        fact: '兩人互動頻繁，宇○常主動提示回答及協助選菜單；上午作業活動期間宇○曾以「老婆」稱呼祐豪，其他時段亦觀察到較多肢體接觸（含一次勾手）。',
                        strategy: '持續觀察雙方互動脈絡與祐豪的真實意願，協助練習表達個人界線。'
                    }
                ],
                healthContext: '',
                summaryAnalysis: '祐豪面對作業困難能主動運用直尺解決問題，具良好問題解決能力；但在同儕互動與團體情境中較偏向被動，面對同儕邀請、稱呼或肢體接觸多以微笑或摸頭帶過，尚需引導建立清楚的自我意見表達與拒絕能力。',
                longTermStrategy: '1. 練習拒絕與表達意見：於日常邀請情境（如看平板、選菜單）引導祐豪說出「好／不要／我自己選」。\n2. 互動界線觀察與確認：持續觀察與宇○之稱呼及勾手等肢體互動意願，教導清楚表達舒服與不舒服的界線。\n3. 思考等待支持：班會及討論時保留充裕思考時間，減少同儕過早代答。',
                notifyStatus: ['不需通報'],
                socialWorkerName: '',
                directorName: '',
                updatedAt
            },
            {
                id: 20261124005,
                serviceTarget: '宇彤',
                recorder: '',
                periodStart: '2026-11-23',
                periodEnd: '2026-11-24',
                unitName,
                privacyNote,
                manualAbcIndex: '11/23 打掃時間被育○誤會未拖廚房地板並遭大聲斥責叫喊（高○協助確認已完成拖拭）；11/24 遭育○誤認拿出盒子摔金紙，11:00 亦遭高○丟玩偶 4-5 次及出言威脅（高○後續道歉但宇彤不接受，支持者尊重雙方意願；細節詳見情緒行為紀錄表）',
                dailyItems: [
                    {
                        dateSlot: '11/23 上午',
                        domain: '作業參與',
                        tag: '進步亮點',
                        fact: '能穩定參與整體金紙作業活動；觀察使用橡皮筋時，經支持者提醒的次數較先前大幅下降。',
                        note: ''
                    },
                    {
                        dateSlot: '11/23 上午',
                        domain: '清潔／責任分工',
                        tag: '優勢維持',
                        fact: '已完成廚房地板拖拭後前往玻璃屋拖地（後經高○確認已完成）；面對育○斥責與支持者詢問時能說明已拖完並拒絕再次打掃。',
                        note: ''
                    },
                    {
                        dateSlot: '11/23 午餐',
                        domain: '生活自理',
                        tag: '優勢維持',
                        fact: '見芷○趴桌哭泣時，主動拿去一張面紙放於芷○桌面，未搶先過度介入同儕當下的狀態。',
                        note: '非常肯定宇彤貼心且拿捏得宜的協助做法'
                    },
                    {
                        dateSlot: '11/23 下午',
                        domain: '班會／團體參與',
                        tag: '進步亮點',
                        fact: '班會中對先前聽過的資訊具良好記憶力，能立即回想並主動提示祐○回答；聯絡簿時間亦協助祐○選擇當日菜單。惟當支持者邀請宇彤分享時，多以「不知道」作為慣用回應。',
                        note: '可將記憶力佳與提示同儕之行為作為優勢，逐步增加自己主動回答的機會'
                    }
                ],
                peerItems: [
                    {
                        peerName: '芷○',
                        relationType: '正向連結',
                        fact: '在芷○有協助需求時主動提供協助（如協助搬運金紙、遞面紙），芷○也會主動提出請求，兩人具一定互助互動。',
                        strategy: '未來可觀察並安排合作任務，發揮互助優勢。'
                    },
                    {
                        peerName: '祐○',
                        relationType: '界線磨合',
                        fact: '互動頻繁，上午作業期間曾以「老婆」稱呼祐○，其他時段亦觀察到較多肢體接觸（含一次勾手），且常協助祐○提示回答與選菜單。',
                        strategy: '確認宇彤對「老婆」稱呼的理解程度，持續觀察雙方互動脈絡與意願並引導合宜界線。'
                    },
                    {
                        peerName: '高○',
                        relationType: '界線磨合',
                        fact: '平時多共同操作計時器、擦乳液及口語聊天；11/24 遭高○丟玩偶與威脅言語，高○事後道歉但宇彤明確表示不接受。',
                        strategy: '尊重宇彤拒絕接受道歉的意願，給予情緒調適空間，待雙方準備好再逐步協助關係修復。'
                    },
                    {
                        peerName: '育○',
                        relationType: '界線磨合',
                        fact: '11/23～11/24 連續兩日因清潔與盒子誤會遭育○大聲叫喊或摔金紙。',
                        strategy: '安撫情緒並肯定其清楚說明事實、堅持自身立場的表現。'
                    }
                ],
                healthContext: '11/23～11/24 連續兩日承受同儕誤會叫喊、丟擲玩偶及威脅性言語，需持續關注其安全感與情緒負擔。',
                summaryAnalysis: '宇彤作業穩定度與使用橡皮筋之獨立性大幅提升，具備優良記憶力與溫和體貼的助人特質（如適度遞面紙、協助搬金紙與提示祐○），面對衝突亦能清楚表達事實與自我界線；惟被直接點名分享時習慣回應「不知道」，且與祐○的親密稱呼及肢體接觸界線需持續釐清引導。',
                longTermStrategy: '1. 優勢轉化主動發言：肯定其記憶力佳與協助同儕的優勢，鼓勵從提示同儕延伸到自己主動回答，減少「不知道」的慣用回應。\n2. 稱呼與肢體界線引導：了解其對「老婆」稱呼的認知，並教導朋友間合宜的稱呼與身體界線。\n3. 衝突後心理支持：尊重其拒絕道歉的界線，持續留意與高○、育○共處時之情緒與安全感。',
                notifyStatus: ['已在情緒表通報'],
                socialWorkerName: '',
                directorName: '',
                updatedAt
            }
        ];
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
