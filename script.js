document.addEventListener('DOMContentLoaded', async () => {
    const storageStatusBar = document.getElementById('storageStatusBar');

    const refreshStorageStatus = async () => {
        if (!storageStatusBar || typeof AppStorage === 'undefined') return;
        try {
            const info = await AppStorage.getStatusSummary();
            if (info.isUnlimited) {
                storageStatusBar.style.background = '#eef7f6';
                storageStatusBar.style.borderColor = '#cce6e4';
                storageStatusBar.style.color = '#245f5d';
                storageStatusBar.innerHTML = `
                    <span>✅ <strong>${info.label}</strong>｜目前已存 <strong>${info.comprehensiveCount}</strong> 筆（${info.capacityText}）</span>
                    <a href="records.html" style="color:#2b7a78; font-weight:bold; text-decoration:underline;">前往紀錄庫 / 備份</a>
                `;
            } else {
                const isNearFull = info.localStorage.percent >= 80;
                storageStatusBar.style.background = isNearFull ? '#fff3cd' : '#eef7f6';
                storageStatusBar.style.borderColor = isNearFull ? '#ffc107' : '#cce6e4';
                storageStatusBar.style.color = isNearFull ? '#856404' : '#245f5d';
                storageStatusBar.innerHTML = `
                    <span>${isNearFull ? '⚠️' : '💾'} <strong>${info.label}</strong>｜目前已存 <strong>${info.comprehensiveCount}</strong> 筆（${info.capacityText}）${isNearFull ? ' — 建議改用「啟動大容量系統.bat」或前往紀錄庫清理共用空間' : ''}</span>
                    <a href="records.html" style="color:${isNearFull ? '#856404' : '#2b7a78'}; font-weight:bold; text-decoration:underline;">空間診斷與清理</a>
                `;
            }
        } catch (err) {
            console.error('更新儲存狀態失敗:', err);
        }
    };

    if (typeof AppStorage !== 'undefined') {
        await AppStorage.init();
        await refreshStorageStatus();
    }

    // 1. 自動設定今天日期
    const dateInput = document.getElementById('recordDate');
    const today = new Date().toISOString().split('T')[0];
    dateInput.value = today;

    // 2. 處理「其他」欄位的顯示與隱藏
    const setupOtherToggle = (radioOrCheckboxId, textInputId, isRadio = false) => {
        const inputElement = document.getElementById(radioOrCheckboxId);
        const textInput = document.getElementById(textInputId);
        
        if (!inputElement || !textInput) return;

        if (isRadio) {
            const radios = document.getElementsByName(inputElement.name);
            radios.forEach(radio => {
                radio.addEventListener('change', () => {
                    if (inputElement.checked) {
                        textInput.classList.add('active');
                        textInput.focus();
                    } else {
                        textInput.classList.remove('active');
                        textInput.value = '';
                    }
                });
            });
        } else {
            inputElement.addEventListener('change', () => {
                if (inputElement.checked) {
                    textInput.classList.add('active');
                    textInput.focus();
                } else {
                    textInput.classList.remove('active');
                    textInput.value = '';
                }
            });
        }
    };

    setupOtherToggle('locOtherRadio', 'locationOther', true);
    setupOtherToggle('obsOtherCheckbox', 'observedOther', false);
    setupOtherToggle('strategyOtherCheckbox', 'strategyOther', false);
    setupOtherToggle('handlingOtherCheckbox', 'handlingOther', false);
    setupOtherToggle('resultOtherRadio', 'resultOther', true);

    // 3. 處理 ABC 區域展開/收合開關
    const toggleAbcBtn = document.getElementById('toggleAbcBtn');
    const abcDetailedSection = document.getElementById('abcDetailedSection');
    
    if (toggleAbcBtn && abcDetailedSection) {
        toggleAbcBtn.addEventListener('change', (e) => {
            if (e.target.checked) {
                abcDetailedSection.style.display = 'block';
                const now = new Date();
                const hours = String(now.getHours()).padStart(2, '0');
                const minutes = String(now.getMinutes()).padStart(2, '0');
                document.getElementById('abcTime').value = `${hours}:${minutes}`;
            } else {
                abcDetailedSection.style.display = 'none';
            }
        });
    }

    // 3.5 自動草稿暫存與還原（改存 sessionStorage，避免佔用 localStorage 空間）
    const formEl = document.getElementById('recordForm');
    const DRAFT_KEY = 'comprehensiveRecordDraft_v1';

    const saveDraft = () => {
        if (!formEl) return;
        const draft = {};
        formEl.querySelectorAll('input, select, textarea').forEach((el, idx) => {
            const key = el.id || `${el.name}_${el.value}_${idx}`;
            if (el.type === 'checkbox' || el.type === 'radio') {
                draft[key] = el.checked;
            } else {
                draft[key] = el.value;
            }
        });
        try {
            sessionStorage.setItem(DRAFT_KEY, JSON.stringify(draft));
        } catch (e) {}
    };

    const restoreDraft = () => {
        const raw = sessionStorage.getItem(DRAFT_KEY) || localStorage.getItem(DRAFT_KEY);
        if (!raw || !formEl) return;
        try {
            const draft = JSON.parse(raw);
            formEl.querySelectorAll('input, select, textarea').forEach((el, idx) => {
                const key = el.id || `${el.name}_${el.value}_${idx}`;
                if (!(key in draft)) return;
                if (el.type === 'checkbox' || el.type === 'radio') {
                    el.checked = Boolean(draft[key]);
                } else if (el.id !== 'recordDate' || draft[key]) {
                    el.value = draft[key];
                }
            });
            if (toggleAbcBtn && abcDetailedSection) {
                abcDetailedSection.style.display = toggleAbcBtn.checked ? 'block' : 'none';
            }
            ['locOtherRadio:locationOther', 'obsOtherCheckbox:observedOther', 'strategyOtherCheckbox:strategyOther', 'handlingOtherCheckbox:handlingOther', 'resultOtherRadio:resultOther'].forEach(pair => {
                const [chkId, txtId] = pair.split(':');
                const chk = document.getElementById(chkId);
                const txt = document.getElementById(txtId);
                if (chk && txt) {
                    txt.classList.toggle('active', chk.checked);
                }
            });
        } catch (err) {
            console.error('還原草稿失敗:', err);
        }
    };

    restoreDraft();
    if (formEl) {
        formEl.addEventListener('input', saveDraft);
        formEl.addEventListener('change', saveDraft);
    }

    // 4. 儲存表單
    document.getElementById('saveBtn').addEventListener('click', async () => {
        let serviceTarget = document.getElementById('serviceTarget').value.trim();
        const recordDate = document.getElementById('recordDate').value;
        let recorder = document.getElementById('recorder').value.trim();
        
        if (!serviceTarget) {
            const inputName = prompt('您尚未填寫最上方的「服務對象」姓名，請直接在此輸入即可完成儲存：', '林芷嫻');
            if (!inputName || !inputName.trim()) {
                document.getElementById('serviceTarget').scrollIntoView({ behavior: 'smooth', block: 'center' });
                document.getElementById('serviceTarget').focus();
                return;
            }
            serviceTarget = inputName.trim();
            document.getElementById('serviceTarget').value = serviceTarget;
        }
        if (!recorder) {
            recorder = '許芳敏';
            document.getElementById('recorder').value = recorder;
        }
        
        // 收集日常資料
        let emotionRadio = document.querySelector('input[name="overallEmotion"]:checked');
        let emotion = emotionRadio ? emotionRadio.value : '未填寫';

        let className = document.getElementById('className').value || '';
        let screamCount = document.getElementById('screamCount').value || '0';
        let timeSlot = document.querySelector('input[name="timeSlot"]:checked')?.value || '';
        let location = document.querySelector('input[name="location"]:checked')?.value || '';
        if(location === '其他' || location === '其它') location += ` (${document.getElementById('locationOther').value})`;

        let observed = Array.from(document.querySelectorAll('input[name="observed"]:checked')).map(el => el.value);
        if(observed.includes('其他')) {
            observed[observed.indexOf('其他')] = `其他 (${document.getElementById('observedOther').value})`;
        }
        
        let morningSit = document.querySelector('select[name="morningSit"]').value;
        let morningPart = document.querySelector('select[name="morningPart"]').value;
        let morningInteract = document.querySelector('select[name="morningInteract"]').value;
        
        let afternoonSit = document.querySelector('select[name="afternoonSit"]').value;
        let afternoonPart = document.querySelector('select[name="afternoonPart"]').value;
        let afternoonInteract = document.querySelector('select[name="afternoonInteract"]').value;

        let strategy = Array.from(document.querySelectorAll('input[name="strategy"]:checked')).map(el => el.value);
        if(strategy.includes('其他')) {
            strategy[strategy.indexOf('其他')] = `其他 (${document.getElementById('strategyOther').value})`;
        }

        let effect = document.querySelector('input[name="effect"]:checked')?.value || '';
        let todayNote = document.getElementById('todayNote').value;
        let tomorrowNote = document.getElementById('tomorrowNote').value;

        // 收集詳細 ABC 資料 (如果有開啟)
        let hasAbc = toggleAbcBtn.checked;
        let abcData = null;

        if (hasAbc) {
            let behaviorCategory = [];
            const catA = document.getElementById('catA').value.trim();
            const catB = document.getElementById('catB').value.trim();
            const catC = document.getElementById('catC').value.trim();
            if (catA) behaviorCategory.push(`A: ${catA}`);
            if (catB) behaviorCategory.push(`B: ${catB}`);
            if (catC) behaviorCategory.push(`C: ${catC}`);

            let handlingMethod = Array.from(document.querySelectorAll('input[name="handlingMethod"]:checked')).map(el => el.value);
            if(handlingMethod.includes('其它')) {
                handlingMethod[handlingMethod.indexOf('其它')] = `其它 (${document.getElementById('handlingOther').value})`;
            }

            let result = document.querySelector('input[name="result"]:checked')?.value || '';
            if(result === '其它') result += ` (${document.getElementById('resultOther').value})`;

            abcData = {
                abcTime: document.getElementById('abcTime').value,
                behaviorCategory: behaviorCategory,
                antecedentType: document.getElementById('antecedentType').value,
                antecedentDesc: document.getElementById('antecedentDesc').value,
                precursorDesc: document.getElementById('precursorDesc').value,
                behaviorDesc: document.getElementById('behaviorDesc').value,
                duration: document.getElementById('duration').value,
                intensity: document.getElementById('intensity').value,
                handlingMethod: handlingMethod,
                result: result,
                functionGain: Array.from(document.querySelectorAll('input[name="functionGain"]:checked')).map(el => el.value),
                functionEscape: Array.from(document.querySelectorAll('input[name="functionEscape"]:checked')).map(el => el.value)
            };
        }

        const record = {
            id: Date.now(),
            serviceTarget,
            recorder,
            date: recordDate,
            timeSlot,
            location,
            emotion,
            observed,
            screamCount,
            className,
            morningSit, morningPart, morningInteract,
            afternoonSit, afternoonPart, afternoonInteract,
            strategy,
            effect,
            todayNote,
            tomorrowNote,
            hasAbc,
            abcData,
            timestamp: new Date().toLocaleString()
        };

        const btn = document.getElementById('saveBtn');
        const originalText = btn.textContent;
        btn.disabled = true;
        btn.textContent = '儲存中...';
        btn.style.backgroundColor = '#1f5f5c';

        try {
            const records = await AppStorage.getComprehensiveRecords();
            records.push(record);
            await AppStorage.saveComprehensiveRecords(records);

            sessionStorage.removeItem(DRAFT_KEY);
            try { localStorage.removeItem(DRAFT_KEY); } catch (e) {}

            await refreshStorageStatus();

            setTimeout(() => {
                alert(`綜合紀錄已成功儲存至資料庫！（目前共 ${records.length} 筆）`);
                btn.disabled = false;
                btn.textContent = originalText;
                btn.style.backgroundColor = '';
                document.getElementById('recordForm').reset();
                document.getElementById('recordDate').value = today;
                abcDetailedSection.style.display = 'none';
            }, 300);
        } catch (err) {
            btn.disabled = false;
            btn.textContent = originalText;
            btn.style.backgroundColor = '';

            const wantDownload = confirm(
                '儲存失敗（瀏覽器共用空間已滿）：' + err.message +
                '\n\n為了避免您剛才輸入的內容遺失，是否要先將「這筆紀錄」下載成備份檔 (.json)？' +
                '\n\n💡 徹底解決方法：\n1. 點兩下資料夾內的「啟動大容量系統.bat」（直接存到電腦硬碟，可存數萬筆永不滿！）\n2. 或前往「資料庫紀錄 → 🧹 空間診斷」查看是哪個舊工具佔滿了 5MB 空間。'
            );
            if (wantDownload && typeof AppStorage !== 'undefined') {
                AppStorage.downloadJSON({ comprehensiveRecords: [record] }, `單筆緊急備份_${serviceTarget}_${recordDate}.json`);
            }
        }
    });
});
