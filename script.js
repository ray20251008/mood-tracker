document.addEventListener('DOMContentLoaded', () => {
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
                // 自動帶入現在時間到 ABC 時間欄位
                const now = new Date();
                const hours = String(now.getHours()).padStart(2, '0');
                const minutes = String(now.getMinutes()).padStart(2, '0');
                document.getElementById('abcTime').value = `${hours}:${minutes}`;
            } else {
                abcDetailedSection.style.display = 'none';
            }
        });
    }

    // 4. 儲存表單
    document.getElementById('saveBtn').addEventListener('click', () => {
        const serviceTarget = document.getElementById('serviceTarget').value;
        const recordDate = document.getElementById('recordDate').value;
        const recorder = document.getElementById('recorder').value;
        
        if (!serviceTarget || !recorder) {
            alert('請填寫服務對象姓名與紀錄人員！');
            document.getElementById('serviceTarget').focus();
            return;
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

        // 儲存到 localStorage (我們使用新的 comprehensiveRecords 以免舊版衝突)
        let records = JSON.parse(localStorage.getItem('comprehensiveRecords') || '[]');
        records.push(record);
        localStorage.setItem('comprehensiveRecords', JSON.stringify(records));
        
        // UI 儲存動畫
        const btn = document.getElementById('saveBtn');
        const originalText = btn.textContent;
        btn.textContent = '儲存中...';
        btn.style.backgroundColor = '#1f5f5c';
        
        setTimeout(() => {
            alert('綜合紀錄已成功儲存至資料庫！');
            btn.textContent = originalText;
            btn.style.backgroundColor = '';
            document.getElementById('recordForm').reset();
            // 恢復
            document.getElementById('recordDate').value = today;
            abcDetailedSection.style.display = 'none';
        }, 800);
    });
});
