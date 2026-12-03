document.addEventListener('DOMContentLoaded', async () => {
    const DRAFT_KEY = 'serviceObservationDraft_v1';

    // DOM 元素
    const storageStatusBanner = document.getElementById('storageStatusBanner');
    const storageStatusText = document.getElementById('storageStatusText');
    const tabFormBtn = document.getElementById('tabFormBtn');
    const tabListBtn = document.getElementById('tabListBtn');
    const formTabPanel = document.getElementById('formTabPanel');
    const listTabPanel = document.getElementById('listTabPanel');
    const obsCountBadge = document.getElementById('obsCountBadge');

    const editModeBanner = document.getElementById('editModeBanner');
    const editModeText = document.getElementById('editModeText');
    const cancelEditBtn = document.getElementById('cancelEditBtn');

    const formEl = document.getElementById('observationForm');
    const obsTargetInput = document.getElementById('obsTarget');
    const targetSuggestions = document.getElementById('targetSuggestions');
    const obsRecorderInput = document.getElementById('obsRecorder');
    const periodStartInput = document.getElementById('periodStart');
    const periodEndInput = document.getElementById('periodEnd');
    const unitNameInput = document.getElementById('unitName');
    const privacyNoteInput = document.getElementById('privacyNote');
    const manualAbcIndexInput = document.getElementById('manualAbcIndex');
    const healthContextInput = document.getElementById('healthContext');
    const summaryAnalysisInput = document.getElementById('summaryAnalysis');
    const longTermStrategyInput = document.getElementById('longTermStrategy');
    const socialWorkerNameInput = document.getElementById('socialWorkerName');
    const directorNameInput = document.getElementById('directorName');

    const syncPreviewContainer = document.getElementById('syncPreviewContainer');
    const resyncBtn = document.getElementById('resyncBtn');
    const dailyItemsList = document.getElementById('dailyItemsList');
    const addDailyBtn = document.getElementById('addDailyBtn');
    const peerItemsList = document.getElementById('peerItemsList');
    const addPeerBtn = document.getElementById('addPeerBtn');

    const loadSampleBtn = document.getElementById('loadSampleBtn');
    const resetFormBtn = document.getElementById('resetFormBtn');
    const saveObsBtn = document.getElementById('saveObsBtn');
    const previewCurrentBtn = document.getElementById('previewCurrentBtn');

    const obsSearchInput = document.getElementById('obsSearchInput');
    const obsTableBody = document.getElementById('obsTableBody');
    const obsEmptyMessage = document.getElementById('obsEmptyMessage');

    const printModal = document.getElementById('printModal');
    const printSheetArea = document.getElementById('printSheetArea');
    const doPrintBtn = document.getElementById('doPrintBtn');
    const closePrintModalBtn = document.getElementById('closePrintModalBtn');

    const abcDetailModal = document.getElementById('abcDetailModal');
    const abcDetailBody = document.getElementById('abcDetailBody');
    const closeAbcDetailBtn = document.getElementById('closeAbcDetailBtn');

    // 狀態資料
    let comprehensiveRecords = [];
    let observationRecords = [];
    let editingRecordId = null;
    let currentSyncSnapshot = null;

    const DAILY_DOMAINS = [
        '作業參與',
        '清潔／責任分工',
        '書寫／認知學習',
        '班會／團體參與',
        '生活自理',
        '物品與個人界線',
        '其他'
    ];

    const DAILY_TAGS = [
        '優勢維持',
        '進步亮點',
        '需日常引導',
        '身心前兆'
    ];

    const PEER_RELATIONS = [
        '正向連結',
        '界線磨合',
        '需引導協助'
    ];

    const NOTIFY_OPTIONS = [
        '已告知社工',
        '已告知主任',
        '已聯繫家屬',
        '已在情緒表通報',
        '不需通報'
    ];

    const escapeHtml = (str) => {
        if (str == null) return '';
        return String(str)
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;');
    };

    const formatIsoDate = (dateObj) => {
        const y = dateObj.getFullYear();
        const m = String(dateObj.getMonth() + 1).padStart(2, '0');
        const d = String(dateObj.getDate()).padStart(2, '0');
        return `${y}-${m}-${d}`;
    };

    const formatRocDateWithWeekday = (isoStr) => {
        if (!isoStr) return '—';
        const parts = isoStr.split('-').map(Number);
        if (parts.length !== 3 || parts.some(isNaN)) return isoStr;
        const [y, m, d] = parts;
        const dt = new Date(y, m - 1, d);
        const weekdays = ['日', '一', '二', '三', '四', '五', '六'];
        const rocYear = y - 1911;
        return `${rocYear}年${m}月${d}日（${weekdays[dt.getDay()]}）`;
    };

    const formatRocRange = (startIso, endIso) => {
        if (!startIso && !endIso) return '未填寫';
        if (!endIso || startIso === endIso) return formatRocDateWithWeekday(startIso);
        const sParts = startIso.split('-').map(Number);
        const eParts = endIso.split('-').map(Number);
        if (sParts.length === 3 && eParts.length === 3 && sParts[0] === eParts[0]) {
            const dtEnd = new Date(eParts[0], eParts[1] - 1, eParts[2]);
            const weekdays = ['日', '一', '二', '三', '四', '五', '六'];
            return `${formatRocDateWithWeekday(startIso)}～${eParts[1]}月${eParts[2]}日（${weekdays[dtEnd.getDay()]}）`;
        }
        return `${formatRocDateWithWeekday(startIso)}～${formatRocDateWithWeekday(endIso)}`;
    };

    // =========================================================================
    // 儲存狀態與資料載入
    // =========================================================================
    const refreshStorageBanner = async () => {
        if (typeof AppStorage === 'undefined') return;
        const info = await AppStorage.getStatusSummary();
        if (info.isUnlimited) {
            storageStatusBanner.classList.remove('warning');
            storageStatusText.innerHTML = `✅ <strong>${escapeHtml(info.label)}</strong>｜綜合紀錄 <strong>${info.comprehensiveCount}</strong> 筆、服務觀察 <strong>${info.serviceObservationCount}</strong> 筆、評估表 <strong>${info.assessmentCount}</strong> 筆`;
        } else {
            const nearFull = info.localStorage.percent >= 80;
            storageStatusBanner.classList.toggle('warning', nearFull);
            storageStatusText.innerHTML = `${nearFull ? '⚠️' : '💾'} <strong>${escapeHtml(info.label)}</strong>｜服務觀察 <strong>${info.serviceObservationCount}</strong> 筆｜${escapeHtml(info.capacityText)}`;
        }
    };

    const refreshTargetSuggestions = () => {
        const names = new Set();
        comprehensiveRecords.forEach(r => {
            if (r.serviceTarget && r.serviceTarget.trim()) names.add(r.serviceTarget.trim());
        });
        observationRecords.forEach(r => {
            if (r.serviceTarget && r.serviceTarget.trim()) names.add(r.serviceTarget.trim());
        });
        targetSuggestions.innerHTML = Array.from(names)
            .sort((a, b) => a.localeCompare(b, 'zh-Hant'))
            .map(name => `<option value="${escapeHtml(name)}"></option>`)
            .join('');
    };

    const loadAllData = async () => {
        comprehensiveRecords = await AppStorage.getComprehensiveRecords();
        observationRecords = await AppStorage.getServiceObservationRecords();
        obsCountBadge.textContent = observationRecords.length;
        refreshTargetSuggestions();
        renderRecordsTable();
        await refreshStorageBanner();
    };

    // =========================================================================
    // 分頁切換
    // =========================================================================
    const switchTab = (tabName) => {
        const isForm = tabName === 'form';
        tabFormBtn.classList.toggle('active', isForm);
        tabListBtn.classList.toggle('active', !isForm);
        formTabPanel.style.display = isForm ? 'block' : 'none';
        listTabPanel.style.display = isForm ? 'none' : 'block';
    };

    tabFormBtn.addEventListener('click', () => switchTab('form'));
    tabListBtn.addEventListener('click', () => switchTab('list'));

    // =========================================================================
    // 快速日期區間設定
    // =========================================================================
    const setQuickRange = (type) => {
        const now = new Date();
        const day = now.getDay(); // 0=日..6=六
        const diffToMon = day === 0 ? -6 : 1 - day;
        let start = new Date(now);
        let end = new Date(now);

        if (type === 'thisWeek') {
            start.setDate(now.getDate() + diffToMon);
            end = new Date(start);
            end.setDate(start.getDate() + 4);
        } else if (type === 'lastWeek') {
            start.setDate(now.getDate() + diffToMon - 7);
            end = new Date(start);
            end.setDate(start.getDate() + 4);
        } else if (type === 'last14') {
            start.setDate(now.getDate() - 13);
            end = now;
        } else if (type === 'thisMonth') {
            start = new Date(now.getFullYear(), now.getMonth(), 1);
            end = new Date(now.getFullYear(), now.getMonth() + 1, 0);
        }

        periodStartInput.value = formatIsoDate(start);
        periodEndInput.value = formatIsoDate(end);
        updateEmotionSync();
        saveDraft();
    };

    document.querySelectorAll('.quick-chip').forEach(btn => {
        btn.addEventListener('click', () => setQuickRange(btn.dataset.range));
    });

    // =========================================================================
    // 情緒行為資料庫自動連動邏輯（核心零重複機制）
    // =========================================================================
    const buildSyncSummary = (targetName, startIso, endIso) => {
        const cleanTarget = (targetName || '').trim();
        if (!cleanTarget) {
            return {
                matchedCount: 0,
                emotionCounts: {},
                workSummary: { participate: 0, partial: 0, none: 0 },
                abcEvents: [],
                notesRef: [],
                syncedAt: new Date().toLocaleString()
            };
        }

        const matched = comprehensiveRecords
            .filter(r => {
                const nameMatch = (r.serviceTarget || '').trim() === cleanTarget;
                if (!nameMatch) return false;
                if (startIso && r.date && r.date < startIso) return false;
                if (endIso && r.date && r.date > endIso) return false;
                return true;
            })
            .sort((a, b) => (a.date || '').localeCompare(b.date || ''));

        const emotionCounts = {};
        const workSummary = { participate: 0, partial: 0, none: 0 };
        const abcEvents = [];
        const notesRef = [];

        matched.forEach(r => {
            if (r.emotion) {
                emotionCounts[r.emotion] = (emotionCounts[r.emotion] || 0) + 1;
            }
            [r.morningPart, r.afternoonPart].forEach(p => {
                if (p === '參與') workSummary.participate++;
                else if (p === '部分') workSummary.partial++;
                else if (p === '完全不參與') workSummary.none++;
            });

            if (r.hasAbc && r.abcData) {
                const a = r.abcData;
                abcEvents.push({
                    recordId: String(r.id),
                    date: r.date || '',
                    time: a.abcTime || r.timeSlot || '',
                    location: r.location || '',
                    categories: Array.isArray(a.behaviorCategory) ? a.behaviorCategory : [],
                    intensity: a.intensity || '',
                    antecedent: a.antecedentDesc || '',
                    behavior: a.behaviorDesc || '',
                    result: a.result || ''
                });
            }

            if ((r.todayNote && r.todayNote.trim()) || (r.tomorrowNote && r.tomorrowNote.trim())) {
                notesRef.push({
                    date: r.date || '',
                    timeSlot: r.timeSlot || '',
                    todayNote: (r.todayNote || '').trim(),
                    tomorrowNote: (r.tomorrowNote || '').trim()
                });
            }
        });

        return {
            matchedCount: matched.length,
            emotionCounts,
            workSummary,
            abcEvents,
            notesRef,
            syncedAt: new Date().toLocaleString()
        };
    };

    const renderSyncPreview = (snapshot, targetName) => {
        if (!targetName || !targetName.trim()) {
            syncPreviewContainer.innerHTML = `<div style="color: var(--text-muted); font-size: 0.92rem;">請先輸入「服務使用者姓名」與「紀錄期間」，系統將自動抓出同期情緒統計與 ABC 事件索引。</div>`;
            return;
        }

        const emotionText = Object.keys(snapshot.emotionCounts).length
            ? Object.entries(snapshot.emotionCounts).map(([k, v]) => `${k} ${v}次`).join('、')
            : '無紀錄';

        const ws = snapshot.workSummary;
        const workTotal = ws.participate + ws.partial + ws.none;
        const workText = workTotal > 0
            ? `參與 ${ws.participate} / 部分 ${ws.partial} / 不參與 ${ws.none}`
            : '無時段評等紀錄';

        let abcHtml = '';
        if (snapshot.abcEvents.length > 0) {
            abcHtml = `
                <div style="font-weight: 700; color: #9e2a2b; font-size: 0.92rem; margin-top: 6px;">
                    ⚠️ 本期重大行為 ABC 事件索引（共 ${snapshot.abcEvents.length} 筆，細節保留於情緒行為紀錄庫，不需重寫）：
                </div>
                <div class="abc-index-list">
                    ${snapshot.abcEvents.map(ev => {
                        const catText = ev.categories.length ? `【${ev.categories.join(' / ')}】` : '';
                        const summary = [ev.behavior, ev.antecedent ? `前事：${ev.antecedent}` : ''].filter(Boolean).join('｜');
                        return `
                            <div class="abc-index-item">
                                <div style="flex: 1;">
                                    <div class="abc-index-meta">${escapeHtml(ev.date)} ${escapeHtml(ev.time)} ${escapeHtml(catText)} ${ev.intensity ? `（強度：${escapeHtml(ev.intensity)}）` : ''}</div>
                                    <div class="abc-index-desc">${escapeHtml(summary || '（詳見情緒行為紀錄庫）')}</div>
                                </div>
                                <button type="button" class="btn-small btn-outline" style="border-color: #d9534f; color: #c9302c;" onclick="openLinkedAbcDetail('${escapeHtml(ev.recordId)}')">查看原紀錄</button>
                            </div>
                        `;
                    }).join('')}
                </div>
            `;
        } else {
            abcHtml = `
                <div style="padding: 9px 12px; background: white; border: 1px solid #d5ecea; border-radius: 6px; font-size: 0.9rem; color: #2b7a78;">
                    ✅ 本期情緒行為紀錄庫中 <strong>無重大行為 ABC 事件</strong>。
                </div>
            `;
        }

        let notesHtml = '';
        if (snapshot.notesRef.length > 0) {
            notesHtml = `
                <details class="note-ref-box">
                    <summary>📎 展開參考同期「每日特別紀錄／明日注意」（共 ${snapshot.notesRef.length} 筆，幫助回憶）</summary>
                    ${snapshot.notesRef.map(n => `
                        <div class="note-ref-item">
                            <strong>${escapeHtml(n.date)} ${escapeHtml(n.timeSlot)}</strong>
                            ${n.todayNote ? `<div>• 特別紀錄：${escapeHtml(n.todayNote)}</div>` : ''}
                            ${n.tomorrowNote ? `<div>• 注意事項：${escapeHtml(n.tomorrowNote)}</div>` : ''}
                        </div>
                    `).join('')}
                </details>
            `;
        }

        syncPreviewContainer.innerHTML = `
            <div class="sync-stats-grid">
                <div class="sync-stat-box">
                    <div class="sync-stat-label">同期每日情緒紀錄</div>
                    <div class="sync-stat-value">${snapshot.matchedCount} 筆</div>
                </div>
                <div class="sync-stat-box">
                    <div class="sync-stat-label">整體情緒分佈</div>
                    <div class="sync-stat-value" style="font-size: 0.9rem;">${escapeHtml(emotionText)}</div>
                </div>
                <div class="sync-stat-box">
                    <div class="sync-stat-label">作業參與度統計</div>
                    <div class="sync-stat-value" style="font-size: 0.9rem;">${escapeHtml(workText)}</div>
                </div>
                <div class="sync-stat-box">
                    <div class="sync-stat-label">連動 ABC 事件數</div>
                    <div class="sync-stat-value ${snapshot.abcEvents.length > 0 ? 'alert' : ''}">${snapshot.abcEvents.length} 筆</div>
                </div>
            </div>
            ${abcHtml}
            ${notesHtml}
        `;
    };

    const updateEmotionSync = () => {
        const targetName = obsTargetInput.value.trim();
        const startIso = periodStartInput.value;
        const endIso = periodEndInput.value;
        currentSyncSnapshot = buildSyncSummary(targetName, startIso, endIso);
        renderSyncPreview(currentSyncSnapshot, targetName);
    };

    obsTargetInput.addEventListener('input', () => { updateEmotionSync(); saveDraft(); });
    periodStartInput.addEventListener('change', () => { updateEmotionSync(); saveDraft(); });
    periodEndInput.addEventListener('change', () => { updateEmotionSync(); saveDraft(); });
    resyncBtn.addEventListener('click', async () => {
        comprehensiveRecords = await AppStorage.getComprehensiveRecords();
        refreshTargetSuggestions();
        updateEmotionSync();
    });

    window.openLinkedAbcDetail = (recordId) => {
        const r = comprehensiveRecords.find(item => String(item.id) === String(recordId));
        if (!r) {
            alert('在目前資料庫中找不到這筆原始情緒紀錄（可能已被刪除）。');
            return;
        }
        const a = r.abcData || {};
        abcDetailBody.innerHTML = `
            <div style="margin-bottom: 12px; padding: 10px 12px; background: #f8f9fa; border-radius: 6px; font-size: 0.92rem;">
                <strong>服務對象：</strong>${escapeHtml(r.serviceTarget)}　
                <strong>日期：</strong>${escapeHtml(r.date)} ${escapeHtml(r.timeSlot)}　
                <strong>地點：</strong>${escapeHtml(r.location)}　
                <strong>紀錄者：</strong>${escapeHtml(r.recorder)}
            </div>
            <div style="line-height: 1.75; font-size: 0.94rem;">
                <div><strong>行為類別：</strong>${escapeHtml((a.behaviorCategory || []).join('、') || '無')}</div>
                <div><strong>發生時間／強度／持續：</strong>${escapeHtml(a.abcTime || '-')} ／ ${escapeHtml(a.intensity || '-')} ／ ${escapeHtml(a.duration || '-')}</div>
                <div><strong>A 前事（${escapeHtml(a.antecedentType || '-')}）：</strong>${escapeHtml(a.antecedentDesc || '無')}</div>
                <div><strong>先兆：</strong>${escapeHtml(a.precursorDesc || '無')}</div>
                <div><strong>B 標的行為：</strong>${escapeHtml(a.behaviorDesc || '無')}</div>
                <div><strong>C 處理方式：</strong>${escapeHtml((a.handlingMethod || []).join('、') || '無')}</div>
                <div><strong>結果反應：</strong>${escapeHtml(a.result || '無')}</div>
                <div><strong>功能假設（獲得）：</strong>${escapeHtml((a.functionGain || []).join('、') || '無')}</div>
                <div><strong>功能假設（逃避／發洩）：</strong>${escapeHtml((a.functionEscape || []).join('、') || '無')}</div>
            </div>
        `;
        abcDetailModal.showModal();
    };

    closeAbcDetailBtn.addEventListener('click', () => abcDetailModal.close());

    // =========================================================================
    // 動態列表：日常觀察項目
    // =========================================================================
    const renumberEntries = (container, prefix) => {
        container.querySelectorAll('.entry-card').forEach((card, idx) => {
            const numEl = card.querySelector('.entry-num');
            if (numEl) numEl.textContent = `${prefix} #${idx + 1}`;
        });
    };

    const addDailyItemRow = (item = {}) => {
        const card = document.createElement('div');
        card.className = 'entry-card daily-entry';
        card.innerHTML = `
            <div class="entry-card-top">
                <span class="entry-num">日常觀察</span>
                <button type="button" class="btn-small btn-danger remove-entry-btn" style="padding: 4px 10px; font-size: 0.8rem;">移除</button>
            </div>
            <div class="entry-grid-3">
                <div>
                    <label>日期／時段</label>
                    <input type="text" class="daily-dateSlot" value="${escapeHtml(item.dateSlot || '')}" placeholder="例：11/23 上午">
                </div>
                <div>
                    <label>面向／活動</label>
                    <select class="daily-domain">
                        ${DAILY_DOMAINS.map(d => `<option value="${d}" ${item.domain === d ? 'selected' : ''}>${d}</option>`).join('')}
                    </select>
                </div>
                <div>
                    <label>觀察性質</label>
                    <select class="daily-tag">
                        ${DAILY_TAGS.map(t => `<option value="${t}" ${item.tag === t ? 'selected' : ''}>${t}</option>`).join('')}
                    </select>
                </div>
            </div>
            <div class="form-group" style="margin-bottom: 10px;">
                <label>觀察到的具體事實</label>
                <textarea class="daily-fact" rows="2" placeholder="記錄客觀行為事實（如：主動要求寫聯絡簿、班會主動回應提問、確認廚房清潔情形…）">${escapeHtml(item.fact || '')}</textarea>
            </div>
            <div class="form-group" style="margin-bottom: 0;">
                <label>備註／即時引導（選填，穩定表現可留空）</label>
                <input type="text" class="daily-note" value="${escapeHtml(item.note || '')}" placeholder="有需要特別備註時再填寫即可...">
            </div>
        `;

        card.querySelector('.remove-entry-btn').addEventListener('click', () => {
            card.remove();
            renumberEntries(dailyItemsList, '日常觀察');
            saveDraft();
        });
        card.addEventListener('input', saveDraft);
        card.addEventListener('change', saveDraft);

        dailyItemsList.appendChild(card);
        renumberEntries(dailyItemsList, '日常觀察');
    };

    const addPeerItemRow = (item = {}) => {
        const card = document.createElement('div');
        card.className = 'entry-card peer-entry';
        card.innerHTML = `
            <div class="entry-card-top">
                <span class="entry-num">同儕互動</span>
                <button type="button" class="btn-small btn-danger remove-entry-btn" style="padding: 4px 10px; font-size: 0.8rem;">移除</button>
            </div>
            <div class="entry-grid-2">
                <div>
                    <label>互動對象（請用代號 ○）</label>
                    <input type="text" class="peer-name" value="${escapeHtml(item.peerName || '')}" placeholder="例：宇○、祐○">
                </div>
                <div>
                    <label>互動性質</label>
                    <select class="peer-relation">
                        ${PEER_RELATIONS.map(r => `<option value="${r}" ${item.relationType === r ? 'selected' : ''}>${r}</option>`).join('')}
                    </select>
                </div>
            </div>
            <div class="form-group" style="margin-bottom: 10px;">
                <label>觀察到的日常互動事實</label>
                <textarea class="peer-fact" rows="2" placeholder="例：互動多為共同操作計時器、擦乳液及口語聊天...">${escapeHtml(item.fact || '')}</textarea>
            </div>
            <div class="form-group" style="margin-bottom: 0;">
                <label>日常引導／機會教育策略（選填）</label>
                <textarea class="peer-strategy" rows="2" placeholder="例：延伸發展共同興趣；或練習表達不舒服也尊重他人說話權利...">${escapeHtml(item.strategy || '')}</textarea>
            </div>
        `;

        card.querySelector('.remove-entry-btn').addEventListener('click', () => {
            card.remove();
            renumberEntries(peerItemsList, '同儕互動');
            saveDraft();
        });
        card.addEventListener('input', saveDraft);
        card.addEventListener('change', saveDraft);

        peerItemsList.appendChild(card);
        renumberEntries(peerItemsList, '同儕互動');
    };

    addDailyBtn.addEventListener('click', () => { addDailyItemRow(); saveDraft(); });
    addPeerBtn.addEventListener('click', () => { addPeerItemRow(); saveDraft(); });

    // =========================================================================
    // 表單資料收集與回填
    // =========================================================================
    const collectFormData = () => {
        const dailyItems = [];
        dailyItemsList.querySelectorAll('.daily-entry').forEach(card => {
            const dateSlot = card.querySelector('.daily-dateSlot').value.trim();
            const domain = card.querySelector('.daily-domain').value;
            const tag = card.querySelector('.daily-tag').value;
            const fact = card.querySelector('.daily-fact').value.trim();
            const note = card.querySelector('.daily-note').value.trim();
            if (dateSlot || fact || note) {
                dailyItems.push({ dateSlot, domain, tag, fact, note });
            }
        });

        const peerItems = [];
        peerItemsList.querySelectorAll('.peer-entry').forEach(card => {
            const peerName = card.querySelector('.peer-name').value.trim();
            const relationType = card.querySelector('.peer-relation').value;
            const fact = card.querySelector('.peer-fact').value.trim();
            const strategy = card.querySelector('.peer-strategy').value.trim();
            if (peerName || fact || strategy) {
                peerItems.push({ peerName, relationType, fact, strategy });
            }
        });

        const notifyStatus = Array.from(document.querySelectorAll('input[name="notifyStatus"]:checked'))
            .map(el => el.value);

        const target = obsTargetInput.value.trim();
        const start = periodStartInput.value;
        const end = periodEndInput.value;
        const syncSnap = buildSyncSummary(target, start, end);

        return {
            id: editingRecordId || Date.now(),
            serviceTarget: target,
            recorder: obsRecorderInput.value.trim(),
            periodStart: start,
            periodEnd: end,
            unitName: unitNameInput.value.trim() || '瑞翔社區日間作業所',
            privacyNote: privacyNoteInput.value.trim() || '本紀錄中其他服務使用者一律以代號（○）呈現。',
            manualAbcIndex: manualAbcIndexInput.value.trim(),
            linkedSummary: syncSnap,
            dailyItems,
            peerItems,
            healthContext: healthContextInput.value.trim(),
            summaryAnalysis: summaryAnalysisInput.value.trim(),
            longTermStrategy: longTermStrategyInput.value.trim(),
            notifyStatus,
            socialWorkerName: socialWorkerNameInput.value.trim(),
            directorName: directorNameInput.value.trim(),
            updatedAt: new Date().toLocaleString()
        };
    };

    const populateForm = (data, isEditMode = false) => {
        editingRecordId = isEditMode ? data.id : null;
        if (isEditMode) {
            editModeBanner.classList.add('active');
            editModeText.textContent = `✏️ 正在編輯既有紀錄：${data.serviceTarget || '未命名'}（${data.periodStart || ''} ～ ${data.periodEnd || ''}）`;
            saveObsBtn.textContent = '💾 更新服務觀察紀錄';
        } else {
            editModeBanner.classList.remove('active');
            saveObsBtn.textContent = '💾 儲存服務觀察紀錄';
        }

        obsTargetInput.value = data.serviceTarget || '';
        obsRecorderInput.value = data.recorder || '';
        periodStartInput.value = data.periodStart || '';
        periodEndInput.value = data.periodEnd || '';
        unitNameInput.value = data.unitName || '瑞翔社區日間作業所';
        privacyNoteInput.value = data.privacyNote || '本紀錄中其他服務使用者一律以代號（○）呈現。';
        manualAbcIndexInput.value = data.manualAbcIndex || '';
        healthContextInput.value = data.healthContext || '';
        summaryAnalysisInput.value = data.summaryAnalysis || '';
        longTermStrategyInput.value = data.longTermStrategy || '';
        socialWorkerNameInput.value = data.socialWorkerName || '';
        directorNameInput.value = data.directorName || '';

        const notifySet = new Set(data.notifyStatus || []);
        document.querySelectorAll('input[name="notifyStatus"]').forEach(cb => {
            cb.checked = notifySet.has(cb.value);
        });

        dailyItemsList.innerHTML = '';
        if (Array.isArray(data.dailyItems) && data.dailyItems.length > 0) {
            data.dailyItems.forEach(item => addDailyItemRow(item));
        } else {
            addDailyItemRow();
        }

        peerItemsList.innerHTML = '';
        if (Array.isArray(data.peerItems) && data.peerItems.length > 0) {
            data.peerItems.forEach(item => addPeerItemRow(item));
        } else {
            addPeerItemRow();
        }

        updateEmotionSync();
    };

    const resetToBlankForm = () => {
        editingRecordId = null;
        editModeBanner.classList.remove('active');
        saveObsBtn.textContent = '💾 儲存服務觀察紀錄';
        formEl.reset();
        unitNameInput.value = '瑞翔社區日間作業所';
        privacyNoteInput.value = '本紀錄中其他服務使用者一律以代號（○）呈現。';
        dailyItemsList.innerHTML = '';
        peerItemsList.innerHTML = '';
        addDailyItemRow();
        addPeerItemRow();
        setQuickRange('thisWeek');
        sessionStorage.removeItem(DRAFT_KEY);
    };

    // 草稿自動暫存
    function saveDraft() {
        if (editingRecordId) return; // 編輯既有紀錄時不覆蓋空白草稿
        try {
            const draft = collectFormData();
            sessionStorage.setItem(DRAFT_KEY, JSON.stringify(draft));
        } catch (e) {}
    }

    const restoreDraftIfAny = () => {
        try {
            const raw = sessionStorage.getItem(DRAFT_KEY);
            if (!raw) return false;
            const draft = JSON.parse(raw);
            if (draft && (draft.serviceTarget || (draft.dailyItems && draft.dailyItems.length) || (draft.peerItems && draft.peerItems.length))) {
                populateForm(draft, false);
                return true;
            }
        } catch (e) {}
        return false;
    };

    formEl.addEventListener('input', saveDraft);
    formEl.addEventListener('change', saveDraft);

    cancelEditBtn.addEventListener('click', () => {
        if (confirm('確定取消編輯並回到空白表單？')) {
            resetToBlankForm();
        }
    });

    resetFormBtn.addEventListener('click', () => {
        if (confirm('確定要清空目前表單內容重新填寫嗎？')) {
            resetToBlankForm();
        }
    });

    // 套用高齊示範範本（不寫入資料庫，方便直接體驗與列印預覽）
    loadSampleBtn.addEventListener('click', () => {
        if (!confirm('將套用「高齊（115/11/23～11/24）」的零重複示範範例到表單中（尚未儲存至資料庫），方便體驗與預覽列印，是否繼續？')) {
            return;
        }
        populateForm({
            serviceTarget: '高齊',
            recorder: '',
            periodStart: '2026-11-23',
            periodEnd: '2026-11-24',
            unitName: '瑞翔社區日間作業所',
            privacyNote: '本紀錄中其他服務使用者一律以代號（○）呈現。',
            manualAbcIndex: '11/24（二）11:00 丟玩偶、碰撞同儕、威脅性言語（A/B/C 詳細紀錄與當下帶往玻璃屋處理，詳見情緒行為紀錄表）',
            dailyItems: [
                {
                    dateSlot: '11/23 上午',
                    domain: '作業參與',
                    tag: '優勢維持',
                    fact: '金紙作業能穩定參與整體作業活動。',
                    note: ''
                },
                {
                    dateSlot: '11/23 上午',
                    domain: '清潔／責任分工',
                    tag: '優勢維持',
                    fact: '支持者請高齊到廚房確認清潔情形，高齊能正確回報宇○已完成廚房地板拖拭。',
                    note: ''
                },
                {
                    dateSlot: '11/23',
                    domain: '物品與個人界線',
                    tag: '需日常引導',
                    fact: '書寫時寫到芷○的名字，發現芷○想拿紙張時，將紙張放到身後；芷○隨後從身後拿走紙張，支持者請芷○歸還。',
                    note: '引導雙方練習事前口語詢問與表達不想借的方式'
                },
                {
                    dateSlot: '11/23 下午',
                    domain: '班會／團體參與',
                    tag: '進步亮點',
                    fact: '班會能主動回應支持者的敘述與提問；今日仍能穩定主動要求書寫聯絡簿作業。',
                    note: ''
                }
            ],
            peerItems: [
                {
                    peerName: '宇○',
                    relationType: '正向連結',
                    fact: '互動多為共同操作計時器、擦乳液及口語聊天。',
                    strategy: '延伸發展共同興趣；11/24 衝突後可作為逐步修復關係的基礎。'
                },
                {
                    peerName: '祐○',
                    relationType: '界線磨合',
                    fact: '較常提醒祐○避免使用特定用語，或在祐○未照其期待回應時進行制止。',
                    strategy: '利用此情境做機會教育：練習「表達自己不舒服，也尊重他人發表意見」，例如：「我可以表達不舒服，但祐○也有說話的權利。」'
                }
            ],
            healthContext: '11/24 上午主訴身體不舒服、頭痛，煩躁感與情緒敏感度較平常明顯升高。',
            summaryAnalysis: '高齊日常作業、班會回應與聯絡簿書寫穩定度佳，且與宇○具日常正向互動基礎；11/24 之衝突與生理頭痛不適高度相關，而非長期敵意，顯示其在生理不適或人際界線受碰觸時，需更多口語替代策略。',
            longTermStrategy: '1. 人際界線：結合與祐○、芷○之日常互動，持續練習表達不舒服並尊重他人界線與發言權。\n2. 生理預警：建立頭痛或不適時主動口頭告知、先至安靜區休息之日常流程。\n3. 優勢延伸：以共同操作計時器等互動為起點，協助與宇○拓展更多正向共同興趣。',
            notifyStatus: ['已在情緒表通報']
        }, false);
        saveDraft();
    });

    // =========================================================================
    // 儲存表單
    // =========================================================================
    formEl.addEventListener('submit', async (e) => {
        e.preventDefault();
        const record = collectFormData();

        if (!record.serviceTarget) {
            alert('請填寫服務使用者姓名！');
            obsTargetInput.focus();
            return;
        }
        if (!record.periodStart || !record.periodEnd) {
            alert('請填寫完整的紀錄期間！');
            return;
        }
        if (record.periodStart > record.periodEnd) {
            alert('紀錄期間的「開始日期」不能晚於「結束日期」喔！');
            return;
        }

        const existingIdx = observationRecords.findIndex(r => String(r.id) === String(record.id));
        if (existingIdx !== -1) {
            observationRecords[existingIdx] = record;
        } else {
            observationRecords.push(record);
        }

        try {
            await AppStorage.saveServiceObservationRecords(observationRecords);
            sessionStorage.removeItem(DRAFT_KEY);
            await loadAllData();
            const actionLabel = existingIdx !== -1 ? '更新' : '儲存';
            if (confirm(`✅ 已成功${actionLabel}「${record.serviceTarget}」的服務觀察紀錄！\n\n要立即開啟正式表單預覽／列印嗎？`)) {
                openPrintPreview(record);
            }
            resetToBlankForm();
            switchTab('list');
        } catch (err) {
            alert('儲存失敗：' + (err.message || err));
        }
    });

    // =========================================================================
    // 觀察紀錄庫列表、編輯、刪除、匯出
    // =========================================================================
    const renderRecordsTable = () => {
        obsTableBody.innerHTML = '';
        const kw = (obsSearchInput.value || '').trim().toLowerCase();

        const sorted = [...observationRecords].sort((a, b) => {
            const cmp = (b.periodEnd || b.periodStart || '').localeCompare(a.periodEnd || a.periodStart || '');
            if (cmp !== 0) return cmp;
            return (Number(b.id) || 0) - (Number(a.id) || 0);
        });

        const filtered = kw
            ? sorted.filter(r => {
                const text = [
                    r.serviceTarget, r.recorder, r.periodStart, r.periodEnd,
                    r.manualAbcIndex, r.summaryAnalysis, r.longTermStrategy,
                    ...(r.dailyItems || []).map(d => `${d.dateSlot} ${d.domain} ${d.fact}`),
                    ...(r.peerItems || []).map(p => `${p.peerName} ${p.fact} ${p.strategy}`)
                ].filter(Boolean).join(' ').toLowerCase();
                return text.includes(kw);
            })
            : sorted;

        if (filtered.length === 0) {
            obsEmptyMessage.textContent = kw
                ? '找不到符合搜尋條件的服務觀察紀錄。'
                : '目前尚無服務觀察紀錄。請切換至「填寫／編輯觀察紀錄」建立第一筆！';
            obsEmptyMessage.style.display = 'block';
            return;
        }
        obsEmptyMessage.style.display = 'none';

        filtered.forEach(r => {
            const tr = document.createElement('tr');
            const peerNames = (r.peerItems || []).map(p => p.peerName).filter(Boolean).join('、') || '—';
            const liveSync = buildSyncSummary(r.serviceTarget, r.periodStart, r.periodEnd);
            const abcCount = liveSync.abcEvents.length;
            const hasManualAbc = Boolean(r.manualAbcIndex && r.manualAbcIndex.trim());

            let syncBadge = `<span style="color:#666;">每日 ${liveSync.matchedCount} 筆</span>`;
            if (abcCount > 0) {
                syncBadge += `<br><span class="tag-badge tag-health">連動 ABC ${abcCount} 筆</span>`;
            } else if (hasManualAbc) {
                syncBadge += `<br><span class="tag-badge tag-guide">含事件索引</span>`;
            }

            tr.innerHTML = `
                <td>${escapeHtml(r.periodStart || '')}<br>～ ${escapeHtml(r.periodEnd || '')}</td>
                <td><strong>${escapeHtml(r.serviceTarget)}</strong></td>
                <td>${(r.dailyItems || []).length} 筆</td>
                <td>${escapeHtml(peerNames)}</td>
                <td>${syncBadge}</td>
                <td>${escapeHtml(r.recorder || '—')}</td>
                <td style="white-space: nowrap;">
                    <button type="button" class="btn-small" onclick="previewSavedRecord('${escapeHtml(String(r.id))}')">🖨️ 檢視／列印</button>
                    <button type="button" class="btn-small btn-outline" onclick="editSavedRecord('${escapeHtml(String(r.id))}')">✏️ 編輯</button>
                    <button type="button" class="btn-small btn-danger" onclick="deleteSavedRecord('${escapeHtml(String(r.id))}')">刪除</button>
                </td>
            `;
            obsTableBody.appendChild(tr);
        });
    };

    obsSearchInput.addEventListener('input', renderRecordsTable);

    window.previewSavedRecord = (id) => {
        const rec = observationRecords.find(r => String(r.id) === String(id));
        if (!rec) return;
        // 預覽時同步抓最新情緒庫摘要（若情緒庫有補登也能即時看到）
        const latestSync = buildSyncSummary(rec.serviceTarget, rec.periodStart, rec.periodEnd);
        const merged = { ...rec, linkedSummary: latestSync.matchedCount > 0 ? latestSync : (rec.linkedSummary || latestSync) };
        openPrintPreview(merged);
    };

    window.editSavedRecord = (id) => {
        const rec = observationRecords.find(r => String(r.id) === String(id));
        if (!rec) return;
        populateForm(rec, true);
        switchTab('form');
        window.scrollTo({ top: 0, behavior: 'smooth' });
    };

    window.deleteSavedRecord = async (id) => {
        const rec = observationRecords.find(r => String(r.id) === String(id));
        if (!rec) return;
        if (!confirm(`確定要刪除「${rec.serviceTarget}（${rec.periodStart}～${rec.periodEnd}）」的服務觀察紀錄嗎？`)) return;
        observationRecords = observationRecords.filter(r => String(r.id) !== String(id));
        await AppStorage.saveServiceObservationRecords(observationRecords);
        await loadAllData();
    };

    // =========================================================================
    // 正式 A4 表單預覽與列印
    // =========================================================================
    const openPrintPreview = (rec) => {
        const snap = rec.linkedSummary || buildSyncSummary(rec.serviceTarget, rec.periodStart, rec.periodEnd);
        const emotionEntries = Object.entries(snap.emotionCounts || {});
        const emotionSummaryText = emotionEntries.length
            ? emotionEntries.map(([k, v]) => `${k} ${v} 次`).join('、')
            : '本期無每日情緒打卡紀錄';

        const ws = snap.workSummary || { participate: 0, partial: 0, none: 0 };
        const workTotal = ws.participate + ws.partial + ws.none;
        const workSummaryText = workTotal > 0
            ? `作業參與度（共 ${workTotal} 時段）：參與 ${ws.participate} 次、部分 ${ws.partial} 次、不參與 ${ws.none} 次`
            : '';

        const abcLines = [];
        if (snap.abcEvents && snap.abcEvents.length > 0) {
            snap.abcEvents.forEach(ev => {
                const cat = ev.categories && ev.categories.length ? `【${ev.categories.join('/')}】` : '';
                abcLines.push(`• ${ev.date} ${ev.time} ${cat} ${ev.behavior || '（詳見情緒行為紀錄庫）'}${ev.intensity ? `（強度：${ev.intensity}）` : ''}`);
            });
        }
        if (rec.manualAbcIndex) {
            abcLines.push(`• ${rec.manualAbcIndex}`);
        }

        const dailyRowsHtml = (rec.dailyItems && rec.dailyItems.length > 0)
            ? rec.dailyItems.map(d => `
                <tr>
                    <td style="width: 16%;">${escapeHtml(d.dateSlot || '—')}</td>
                    <td style="width: 18%;">${escapeHtml(d.domain || '—')}</td>
                    <td style="width: 14%;">${escapeHtml(d.tag || '—')}</td>
                    <td>${escapeHtml(d.fact || '—')}${d.note ? `\n（備註：${escapeHtml(d.note)}）` : ''}</td>
                </tr>
            `).join('')
            : `<tr><td colspan="4" style="text-align: center; color: #777;">本期無特別登錄之日常觀察項目</td></tr>`;

        const peerRowsHtml = (rec.peerItems && rec.peerItems.length > 0)
            ? rec.peerItems.map(p => `
                <tr>
                    <td style="width: 14%;">${escapeHtml(p.peerName || '—')}</td>
                    <td style="width: 14%;">${escapeHtml(p.relationType || '—')}</td>
                    <td style="width: 36%;">${escapeHtml(p.fact || '—')}</td>
                    <td style="width: 36%;">${escapeHtml(p.strategy || '—')}</td>
                </tr>
            `).join('')
            : `<tr><td colspan="4" style="text-align: center; color: #777;">本期無特別登錄之同儕互動項目</td></tr>`;

        const notifySet = new Set(rec.notifyStatus || []);
        const notifyLine = NOTIFY_OPTIONS.map(opt => `${notifySet.has(opt) ? '☑' : '☐'} ${opt}`).join('　');

        const recorderSign = rec.recorder ? `${escapeHtml(rec.recorder)}` : '＿＿＿＿＿＿';
        const swSign = rec.socialWorkerName ? `${escapeHtml(rec.socialWorkerName)}` : '＿＿＿＿＿＿';
        const dirSign = rec.directorName ? `${escapeHtml(rec.directorName)}` : '＿＿＿＿＿＿';

        printSheetArea.innerHTML = `
            <div class="print-sheet">
                <div class="print-title">服務觀察紀錄｜${escapeHtml(rec.serviceTarget || '未填寫')}</div>
                <div class="print-meta">
                    <div><strong>服務使用者：</strong>${escapeHtml(rec.serviceTarget || '—')}</div>
                    <div><strong>紀錄期間：</strong>${escapeHtml(formatRocRange(rec.periodStart, rec.periodEnd))}</div>
                    <div><strong>單位：</strong>${escapeHtml(rec.unitName || '瑞翔社區日間作業所')}</div>
                </div>
                <div class="print-privacy">註：${escapeHtml(rec.privacyNote || '本紀錄中其他服務使用者一律以代號（○）呈現。')}</div>

                <div class="print-section-title">一、情緒行為資料庫期間摘要（ABC 細節留存於情緒行為紀錄表，不重複填寫）</div>
                <div class="print-sync-box">
                    <div><strong>同期每日紀錄：</strong>共 ${snap.matchedCount || 0} 筆（整體情緒：${escapeHtml(emotionSummaryText)}）${workSummaryText ? `｜${escapeHtml(workSummaryText)}` : ''}</div>
                    <div style="margin-top: 5px;">
                        <strong>重大行為 ABC 事件索引：</strong>
                        ${abcLines.length > 0
                            ? `<div style="margin-top: 3px; white-space: pre-wrap;">${escapeHtml(abcLines.join('\n'))}</div>`
                            : '☑ 本期無重大行為 ABC 事件'}
                    </div>
                </div>

                <div class="print-section-title">二、日常能力、優勢與具體觀察紀錄</div>
                <table class="print-table">
                    <thead>
                        <tr>
                            <th>日期／時段</th>
                            <th>面向／活動</th>
                            <th>觀察性質</th>
                            <th>觀察到的具體事實</th>
                        </tr>
                    </thead>
                    <tbody>${dailyRowsHtml}</tbody>
                </table>

                <div class="print-section-title">三、同儕互動觀察</div>
                <table class="print-table">
                    <thead>
                        <tr>
                            <th>互動對象</th>
                            <th>互動性質</th>
                            <th>觀察到的日常互動事實</th>
                            <th>日常引導／機會教育策略</th>
                        </tr>
                    </thead>
                    <tbody>${peerRowsHtml}</tbody>
                </table>

                <div class="print-section-title">四、期間綜合分析、中長期支持策略與通報聯繫</div>
                <table class="print-table">
                    <tbody>
                        ${rec.healthContext ? `<tr><th style="width: 20%;">身心／環境背景</th><td>${escapeHtml(rec.healthContext)}</td></tr>` : ''}
                        <tr>
                            <th style="width: 20%;">支持者綜合分析</th>
                            <td>${escapeHtml(rec.summaryAnalysis || '—')}</td>
                        </tr>
                        <tr>
                            <th>後續中長期策略</th>
                            <td>${escapeHtml(rec.longTermStrategy || '—')}</td>
                        </tr>
                        <tr>
                            <th>通報／聯繫</th>
                            <td>${notifyLine}</td>
                        </tr>
                    </tbody>
                </table>

                <div class="print-sign-row">
                    <div>紀錄者：${recorderSign}</div>
                    <div>社工：${swSign}</div>
                    <div>主任：${dirSign}</div>
                </div>
            </div>
        `;
        printModal.showModal();
    };

    previewCurrentBtn.addEventListener('click', () => {
        const draftRec = collectFormData();
        openPrintPreview(draftRec);
    });

    doPrintBtn.addEventListener('click', () => window.print());
    closePrintModalBtn.addEventListener('click', () => printModal.close());

    // =========================================================================
    // 匯出 CSV / 完整備份 / 還原
    // =========================================================================
    document.getElementById('exportObsCsvBtn').addEventListener('click', () => {
        if (observationRecords.length === 0) {
            alert('目前沒有服務觀察紀錄可以匯出！');
            return;
        }
        const escCsv = (val) => '"' + String(val || '').replace(/"/g, '""').replace(/\r?\n/g, ' ') + '"';
        let csv = '\uFEFF紀錄期間(起),紀錄期間(迄),服務使用者,紀錄者,單位,連動ABC事件數,手動事件索引,日常觀察摘要,同儕互動摘要,身心背景,支持者綜合分析,後續中長期策略,通報聯繫\n';

        observationRecords.forEach(r => {
            const snap = buildSyncSummary(r.serviceTarget, r.periodStart, r.periodEnd);
            const dailyText = (r.dailyItems || []).map(d => `[${d.dateSlot}/${d.domain}/${d.tag}] ${d.fact}${d.note ? '(' + d.note + ')' : ''}`).join('；');
            const peerText = (r.peerItems || []).map(p => `[${p.peerName}/${p.relationType}] ${p.fact} => ${p.strategy}`).join('；');
            const row = [
                r.periodStart, r.periodEnd, r.serviceTarget, r.recorder, r.unitName,
                snap.abcEvents.length, r.manualAbcIndex, dailyText, peerText,
                r.healthContext, r.summaryAnalysis, r.longTermStrategy,
                (r.notifyStatus || []).join(';')
            ];
            csv += row.map(escCsv).join(',') + '\n';
        });

        const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `服務觀察紀錄_${formatIsoDate(new Date())}.csv`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        setTimeout(() => URL.revokeObjectURL(url), 1000);
    });

    document.getElementById('exportObsJsonBtn').addEventListener('click', async () => {
        await AppStorage.exportAllBackup();
    });

    const importInput = document.getElementById('importObsJsonInput');
    document.getElementById('importObsJsonBtn').addEventListener('click', () => {
        importInput.value = '';
        importInput.click();
    });

    importInput.addEventListener('change', async (e) => {
        const file = e.target.files?.[0];
        if (!file) return;
        try {
            const text = await file.text();
            const res = await AppStorage.importBackup(text, false);
            await loadAllData();
            alert(
                `匯入完成！\n` +
                `• 綜合情緒紀錄：新增 ${res.addedComprehensive} 筆（共 ${res.totalComprehensive} 筆）\n` +
                `• 服務觀察紀錄：新增 ${res.addedServiceObservation} 筆（共 ${res.totalServiceObservation} 筆）\n` +
                `• 接案評估表：新增 ${res.addedAssessment} 筆（共 ${res.totalAssessment} 筆）`
            );
        } catch (err) {
            alert('匯入失敗：' + err.message);
        }
    });

    // =========================================================================
    // 上傳 Word / 照片 AI 自動填表功能
    // =========================================================================
    const wordImportModal = document.getElementById('wordImportModal');
    const openWordImportBtn = document.getElementById('openWordImportBtn');
    const openWordImportFromListBtn = document.getElementById('openWordImportFromListBtn');
    const closeWordImportBtn = document.getElementById('closeWordImportBtn');
    const aiWordApiKeyInput = document.getElementById('aiWordApiKey');
    const saveWordApiKeyBtn = document.getElementById('saveWordApiKeyBtn');
    const testWordApiKeyBtn = document.getElementById('testWordApiKeyBtn');
    const wordDropzone = document.getElementById('wordDropzone');
    const wordUploadInput = document.getElementById('wordUploadInput');
    const uploadedFileChips = document.getElementById('uploadedFileChips');
    const aiWordRawTextInput = document.getElementById('aiWordRawText');
    const aiWordRecorderInput = document.getElementById('aiWordRecorder');
    const aiWordYearInput = document.getElementById('aiWordYear');
    const runWordAiParseBtn = document.getElementById('runWordAiParseBtn');
    const runWordLocalParseBtn = document.getElementById('runWordLocalParseBtn');
    const clearWordUploadBtn = document.getElementById('clearWordUploadBtn');
    const wordParseStatus = document.getElementById('wordParseStatus');
    const wordParsedResultsSection = document.getElementById('wordParsedResultsSection');
    const wordParsedTitle = document.getElementById('wordParsedTitle');
    const wordParsedCards = document.getElementById('wordParsedCards');
    const saveAllParsedObsBtn = document.getElementById('saveAllParsedObsBtn');

    let selectedUploadFiles = [];
    let aiParsedRecords = [];

    const openWordImportDialog = async () => {
        const savedKey = await AppStorage.getSetting('geminiApiKey', '');
        if (savedKey && aiWordApiKeyInput) {
            aiWordApiKeyInput.value = savedKey;
        }
        if (aiWordRecorderInput && !aiWordRecorderInput.value && obsRecorderInput.value.trim()) {
            aiWordRecorderInput.value = obsRecorderInput.value.trim();
        }
        if (aiWordYearInput && !aiWordYearInput.value) {
            aiWordYearInput.value = String(new Date().getFullYear());
        }
        wordImportModal.showModal();
    };

    if (openWordImportBtn) openWordImportBtn.addEventListener('click', openWordImportDialog);
    if (openWordImportFromListBtn) openWordImportFromListBtn.addEventListener('click', openWordImportDialog);
    if (closeWordImportBtn) closeWordImportBtn.addEventListener('click', () => wordImportModal.close());

    if (saveWordApiKeyBtn) {
        saveWordApiKeyBtn.addEventListener('click', async () => {
            const key = aiWordApiKeyInput.value.trim();
            if (!key) {
                alert('請輸入有效的 Gemini API Key！');
                return;
            }
            await AppStorage.saveSetting('geminiApiKey', key);
            alert('API 金鑰已安全儲存！（與「AI 分析儀表板」共用）');
        });
    }

    const renderUploadedChips = () => {
        if (!uploadedFileChips) return;
        if (selectedUploadFiles.length === 0) {
            uploadedFileChips.innerHTML = '';
            return;
        }
        uploadedFileChips.innerHTML = selectedUploadFiles.map((f, idx) => {
            const kb = Math.max(1, Math.round(f.size / 1024));
            return `<span class="file-chip">📎 ${escapeHtml(f.name)} (${kb} KB) <button type="button" data-file-idx="${idx}" style="border:none;background:none;color:#c9302c;cursor:pointer;font-weight:bold;padding:0 2px;">&times;</button></span>`;
        }).join('');
        uploadedFileChips.querySelectorAll('button[data-file-idx]').forEach(btn => {
            btn.addEventListener('click', (ev) => {
                ev.stopPropagation();
                const idx = Number(btn.dataset.fileIdx);
                selectedUploadFiles.splice(idx, 1);
                renderUploadedChips();
            });
        });
    };

    const addUploadFiles = (fileList) => {
        const incoming = Array.from(fileList || []);
        incoming.forEach(f => {
            const dup = selectedUploadFiles.some(x => x.name === f.name && x.size === f.size);
            if (!dup) selectedUploadFiles.push(f);
        });
        renderUploadedChips();
    };

    if (wordDropzone && wordUploadInput) {
        wordDropzone.addEventListener('click', () => {
            wordUploadInput.value = '';
            wordUploadInput.click();
        });
        wordUploadInput.addEventListener('change', (e) => addUploadFiles(e.target.files));
        wordDropzone.addEventListener('dragover', (e) => {
            e.preventDefault();
            wordDropzone.classList.add('dragover');
        });
        wordDropzone.addEventListener('dragleave', () => wordDropzone.classList.remove('dragover'));
        wordDropzone.addEventListener('drop', (e) => {
            e.preventDefault();
            wordDropzone.classList.remove('dragover');
            addUploadFiles(e.dataTransfer.files);
        });
    }

    if (clearWordUploadBtn) {
        clearWordUploadBtn.addEventListener('click', () => {
            selectedUploadFiles = [];
            aiParsedRecords = [];
            renderUploadedChips();
            if (aiWordRawTextInput) aiWordRawTextInput.value = '';
            if (wordParseStatus) wordParseStatus.style.display = 'none';
            if (wordParsedResultsSection) wordParsedResultsSection.style.display = 'none';
            if (wordParsedCards) wordParsedCards.innerHTML = '';
        });
    }

    // 內建純瀏覽器 .docx 文字擷取備援（離線或 CDN 載入失敗時仍可讀取 Word）
    const extractDocxTextFallback = async (arrayBuffer) => {
        const bytes = new Uint8Array(arrayBuffer);
        const view = new DataView(arrayBuffer);
        let eocdOffset = -1;
        for (let i = bytes.length - 22; i >= Math.max(0, bytes.length - 65557); i--) {
            if (view.getUint32(i, true) === 0x06054b50) {
                eocdOffset = i;
                break;
            }
        }
        if (eocdOffset === -1) throw new Error('無法解析此 .docx 檔案結構');
        const cdSize = view.getUint32(eocdOffset + 12, true);
        const cdOffset = view.getUint32(eocdOffset + 16, true);
        const decoder = new TextDecoder('utf-8');
        let ptr = cdOffset;
        const end = cdOffset + cdSize;
        while (ptr < end) {
            if (view.getUint32(ptr, true) !== 0x02014b50) break;
            const compMethod = view.getUint16(ptr + 10, true);
            const compSize = view.getUint32(ptr + 20, true);
            const nameLen = view.getUint16(ptr + 28, true);
            const extraLen = view.getUint16(ptr + 30, true);
            const commentLen = view.getUint16(ptr + 32, true);
            const localHeaderOffset = view.getUint32(ptr + 42, true);
            const fileName = decoder.decode(bytes.subarray(ptr + 46, ptr + 46 + nameLen));
            if (fileName === 'word/document.xml') {
                const lNameLen = view.getUint16(localHeaderOffset + 26, true);
                const lExtraLen = view.getUint16(localHeaderOffset + 28, true);
                const dataStart = localHeaderOffset + 30 + lNameLen + lExtraLen;
                const compressed = bytes.subarray(dataStart, dataStart + compSize);
                let xmlText = '';
                if (compMethod === 0) {
                    xmlText = decoder.decode(compressed);
                } else if (compMethod === 8 && typeof DecompressionStream !== 'undefined') {
                    const ds = new DecompressionStream('deflate-raw');
                    const stream = new Blob([compressed]).stream().pipeThrough(ds);
                    xmlText = await new Response(stream).text();
                } else {
                    throw new Error('瀏覽器不支援離線解壓縮此 Word 檔，請確認網路連線後重試');
                }
                const doc = new DOMParser().parseFromString(xmlText, 'application/xml');
                const paras = Array.from(doc.getElementsByTagNameNS('*', 'p'));
                return paras.map(p => Array.from(p.getElementsByTagNameNS('*', 't')).map(t => t.textContent).join('')).filter(Boolean).join('\n');
            }
            ptr += 46 + nameLen + extraLen + commentLen;
        }
        throw new Error('Word 檔內找不到 word/document.xml');
    };

    const readDocxText = async (file) => {
        const arrayBuffer = await file.arrayBuffer();
        if (window.mammoth && typeof window.mammoth.extractRawText === 'function') {
            try {
                const res = await window.mammoth.extractRawText({ arrayBuffer });
                if (res && res.value && res.value.trim()) return res.value.trim();
            } catch (e) {
                console.warn('mammoth 讀取失敗，改用內建解析器:', e);
            }
        }
        return (await extractDocxTextFallback(arrayBuffer)).trim();
    };

    const fileToBase64 = (file) => new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => {
            const str = String(reader.result || '');
            const idx = str.indexOf(',');
            resolve(idx >= 0 ? str.slice(idx + 1) : str);
        };
        reader.onerror = () => reject(new Error(`無法讀取檔案：${file.name}`));
        reader.readAsDataURL(file);
    });

    // 上傳照片前自動壓縮瘦身（最大邊 1024px、JPEG 0.75），加速視覺辨識並避免逾時
    const compressImageToBase64 = (file, maxDim = 1024, quality = 0.75) => new Promise((resolve, reject) => {
        const url = URL.createObjectURL(file);
        const img = new Image();
        img.onload = () => {
            try {
                let w = img.naturalWidth || img.width;
                let h = img.naturalHeight || img.height;
                if (w > maxDim || h > maxDim) {
                    const ratio = Math.min(maxDim / w, maxDim / h);
                    w = Math.round(w * ratio);
                    h = Math.round(h * ratio);
                }
                const canvas = document.createElement('canvas');
                canvas.width = w;
                canvas.height = h;
                const ctx = canvas.getContext('2d');
                ctx.fillStyle = '#ffffff';
                ctx.fillRect(0, 0, w, h);
                ctx.drawImage(img, 0, 0, w, h);
                const dataUrl = canvas.toDataURL('image/jpeg', quality);
                URL.revokeObjectURL(url);
                const commaIdx = dataUrl.indexOf(',');
                resolve({ mime_type: 'image/jpeg', data: commaIdx >= 0 ? dataUrl.slice(commaIdx + 1) : dataUrl });
            } catch (e) {
                URL.revokeObjectURL(url);
                fileToBase64(file)
                    .then(data => resolve({ mime_type: file.type || 'image/jpeg', data }))
                    .catch(reject);
            }
        };
        img.onerror = () => {
            URL.revokeObjectURL(url);
            fileToBase64(file)
                .then(data => resolve({ mime_type: file.type || 'image/jpeg', data }))
                .catch(reject);
        };
        img.src = url;
    });

    const fetchWithTimeout = async (url, options = {}, timeoutMs = 45000) => {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), timeoutMs);
        try {
            return await fetch(url, { ...options, signal: controller.signal });
        } finally {
            clearTimeout(timer);
        }
    };

    const discoverGeminiModelsForKey = async (apiKey) => {
        const res = await fetchWithTimeout(
            `https://generativelanguage.googleapis.com/v1beta/models?key=${encodeURIComponent(apiKey)}&pageSize=100`,
            { method: 'GET' },
            15000
        );
        if (!res.ok) {
            let msg = `HTTP ${res.status}`;
            try {
                const j = await res.json();
                msg = j.error?.message || msg;
            } catch (e) {}
            const err = new Error(msg);
            err.status = res.status;
            throw err;
        }
        const data = await res.json();
        const rawModels = Array.isArray(data.models) ? data.models : [];

        const usable = rawModels
            .filter(m => {
                const name = String(m.name || '').replace(/^models\//, '');
                const methods = Array.isArray(m.supportedGenerationMethods) ? m.supportedGenerationMethods : [];
                if (!methods.includes('generateContent')) return false;
                if (!/^gemini-/i.test(name)) return false;
                if (/embedding|imagen|veo|tts|audio|robotics|computer-use|deep-research|aqa|lyria|live|image/i.test(name)) return false;
                return true;
            })
            .map(m => String(m.name || '').replace(/^models\//, ''));

        const scoreModel = (name) => {
            const lower = name.toLowerCase();
            if (/^gemini-3\.8-flash$/.test(lower)) return 10000;
            const verMatch = lower.match(/^gemini-(\d+)(?:\.(\d+))?/);
            const major = verMatch ? Number(verMatch[1]) : 0;
            const minor = verMatch && verMatch[2] ? Number(verMatch[2]) : 0;
            if (lower.includes('flash')) {
                let score = 7000 + major * 200 + minor * 20;
                if (lower === 'gemini-flash-latest') score = 8200;
                if (lower.includes('lite')) score += 10;
                if (lower.includes('preview') || lower.includes('exp')) score -= 150;
                return score;
            }
            if (lower.includes('hydrogen')) return 6500;
            return major * 500 + minor * 50;
        };

        return [...new Set(usable)].sort((a, b) => scoreModel(b) - scoreModel(a)).slice(0, 12);
    };

    if (testWordApiKeyBtn) {
        testWordApiKeyBtn.addEventListener('click', async () => {
            const apiKey = (aiWordApiKeyInput?.value || '').trim();
            if (!apiKey) {
                alert('請先貼上 Gemini API Key 再測試連線！');
                aiWordApiKeyInput?.focus();
                return;
            }
            wordParseStatus.style.display = 'block';
            wordParseStatus.style.background = '#eef7f6';
            wordParseStatus.style.color = '#245f5d';
            wordParseStatus.textContent = '🔌 正在測試與 Google Gemini API 的連線與可用模型...';
            testWordApiKeyBtn.disabled = true;
            try {
                const models = await discoverGeminiModelsForKey(apiKey);
                await AppStorage.saveSetting('geminiApiKey', apiKey);
                wordParseStatus.style.background = '#e6f6ec';
                wordParseStatus.style.color = '#1e7e34';
                wordParseStatus.textContent = models.length
                    ? `✅ 連線正常！您的金鑰目前可用模型：${models.slice(0, 5).join('、')}`
                    : '⚠️ 連線成功，但未查到可用的 Gemini 文字模型。';
            } catch (err) {
                wordParseStatus.style.background = '#fdecea';
                wordParseStatus.style.color = '#a71d2a';
                const isNet = err.name === 'AbortError' || /Failed to fetch|NetworkError/i.test(String(err.message || err));
                wordParseStatus.textContent = isNet
                    ? '❌ 無法連線到 Google Gemini 伺服器（Failed to fetch）：可能是目前網路環境／防火牆阻擋或斷線。建議改用「⚡ 免連網本機解析（Word／文字）」或改連手機熱點後再試！'
                    : `❌ API 金鑰或伺服器回應錯誤：${err.message || err}`;
            } finally {
                testWordApiKeyBtn.disabled = false;
            }
        });
    }

    const normalizeParsedObsRecord = (raw, idx, defaultRecorder) => {
        const todayIso = formatIsoDate(new Date());
        const isoRe = /^\d{4}-\d{2}-\d{2}$/;
        const start = isoRe.test(raw.periodStart || '') ? raw.periodStart : todayIso;
        const end = isoRe.test(raw.periodEnd || '') ? raw.periodEnd : start;
        const dailyItems = Array.isArray(raw.dailyItems)
            ? raw.dailyItems
                .filter(d => d && (d.fact || d.note))
                .map(d => ({
                    dateSlot: String(d.dateSlot || '').trim(),
                    domain: DAILY_DOMAINS.includes(d.domain) ? d.domain : '其他',
                    tag: DAILY_TAGS.includes(d.tag) ? d.tag : '優勢維持',
                    fact: String(d.fact || '').trim(),
                    note: String(d.note || '').trim()
                }))
            : [];
        const peerItems = Array.isArray(raw.peerItems)
            ? raw.peerItems
                .filter(p => p && (p.peerName || p.fact))
                .map(p => ({
                    peerName: String(p.peerName || '').trim(),
                    relationType: PEER_RELATIONS.includes(p.relationType) ? p.relationType : '正向連結',
                    fact: String(p.fact || '').trim(),
                    strategy: String(p.strategy || '').trim()
                }))
            : [];
        const notifyStatus = Array.isArray(raw.notifyStatus)
            ? raw.notifyStatus.filter(n => NOTIFY_OPTIONS.includes(n))
            : [];

        const target = String(raw.serviceTarget || '').trim() || `未命名對象${idx + 1}`;
        return {
            id: Date.now() + idx * 10 + Math.floor(Math.random() * 9),
            serviceTarget: target,
            recorder: String(raw.recorder || defaultRecorder || '').trim(),
            periodStart: start <= end ? start : end,
            periodEnd: start <= end ? end : start,
            unitName: '瑞翔社區日間作業所',
            privacyNote: '本紀錄中其他服務使用者一律以代號（○）呈現。',
            manualAbcIndex: String(raw.manualAbcIndex || '').trim(),
            linkedSummary: buildSyncSummary(target, start, end),
            dailyItems,
            peerItems,
            healthContext: String(raw.healthContext || '').trim(),
            summaryAnalysis: String(raw.summaryAnalysis || '').trim(),
            longTermStrategy: String(raw.longTermStrategy || '').trim(),
            notifyStatus: notifyStatus.length ? notifyStatus : ['不需通報'],
            socialWorkerName: '',
            directorName: '',
            updatedAt: new Date().toLocaleString()
        };
    };

    const renderParsedResultCards = () => {
        if (!wordParsedCards || !wordParsedResultsSection) return;
        wordParsedTitle.textContent = `解析完成：共 ${aiParsedRecords.length} 位服務使用者（請勾選要存入的項目，或單筆帶入表單修改）`;
        wordParsedCards.innerHTML = aiParsedRecords.map((rec, idx) => `
            <div class="parsed-card">
                <div class="parsed-card-header">
                    <label style="display:flex; align-items:center; gap:8px; cursor:pointer; font-weight:700; font-size:1rem; color:var(--primary-color); margin:0;">
                        <input type="checkbox" class="parsed-rec-check" data-idx="${idx}" checked>
                        <span>${escapeHtml(rec.serviceTarget)}（${escapeHtml(rec.periodStart)} ～ ${escapeHtml(rec.periodEnd)}）</span>
                    </label>
                    <button type="button" class="btn-small btn-outline fill-single-parsed-btn" data-idx="${idx}">✏️ 帶入表單檢視修改</button>
                </div>
                <div class="parsed-card-meta">
                    <div><strong>日常觀察：</strong>${rec.dailyItems.length} 筆｜<strong>同儕互動：</strong>${rec.peerItems.length} 位（${escapeHtml(rec.peerItems.map(p => p.peerName).join('、') || '無')}）</div>
                    ${rec.manualAbcIndex ? `<div style="color:#a71d2a;"><strong>事件索引：</strong>${escapeHtml(rec.manualAbcIndex)}</div>` : ''}
                    ${rec.summaryAnalysis ? `<div><strong>綜合分析：</strong>${escapeHtml(rec.summaryAnalysis)}</div>` : ''}
                </div>
            </div>
        `).join('');

        wordParsedCards.querySelectorAll('.fill-single-parsed-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                const idx = Number(btn.dataset.idx);
                const rec = aiParsedRecords[idx];
                if (!rec) return;
                populateForm(rec, false);
                saveDraft();
                wordImportModal.close();
                switchTab('form');
                window.scrollTo({ top: 0, behavior: 'smooth' });
            });
        });

        wordParsedResultsSection.style.display = 'block';
    };

    if (runWordAiParseBtn) {
        runWordAiParseBtn.addEventListener('click', async () => {
            const apiKey = (aiWordApiKeyInput?.value || '').trim();
            if (!apiKey) {
                alert('請先輸入 Gemini API Key 再進行 AI 解析！（可點上方「免費申請」取得）');
                aiWordApiKeyInput?.focus();
                return;
            }
            const pastedText = (aiWordRawTextInput?.value || '').trim();
            if (selectedUploadFiles.length === 0 && !pastedText) {
                alert('請先上傳 Word 檔（.docx）、文字檔、照片／PDF，或直接貼上觀察紀錄文字！');
                return;
            }

            await AppStorage.saveSetting('geminiApiKey', apiKey);

            const defaultYear = Number(aiWordYearInput?.value) || new Date().getFullYear();
            const defaultRecorder = (aiWordRecorderInput?.value || '').trim();

            runWordAiParseBtn.disabled = true;
            runWordAiParseBtn.textContent = '⏳ 正在讀取檔案並交由 AI 解析中...';
            wordParseStatus.style.display = 'block';
            wordParseStatus.style.background = '#eef7f6';
            wordParseStatus.style.color = '#245f5d';
            wordParseStatus.textContent = '📄 步驟 1/2：正在讀取您上傳的檔案內容...';
            wordParsedResultsSection.style.display = 'none';

            try {
                const parts = [];
                const extractedTexts = [];

                for (const file of selectedUploadFiles) {
                    const lower = file.name.toLowerCase();
                    if (lower.endsWith('.docx')) {
                        const txt = await readDocxText(file);
                        extractedTexts.push(`【Word 檔：${file.name}】\n${txt}`);
                    } else if (lower.endsWith('.doc')) {
                        throw new Error(`檔案「${file.name}」為舊版 .doc 格式，請在 Word 中「另存新檔」成 .docx 後再上傳，或直接複製文字貼到下方文字框。`);
                    } else if (lower.endsWith('.txt')) {
                        const txt = await file.text();
                        extractedTexts.push(`【文字檔：${file.name}】\n${txt}`);
                    } else if (/\.pdf$/i.test(lower)) {
                        const base64 = await fileToBase64(file);
                        parts.push({ inline_data: { mime_type: 'application/pdf', data: base64 } });
                    } else if (/\.(jpg|jpeg|png|webp)$/i.test(lower)) {
                        const compressed = await compressImageToBase64(file);
                        parts.push({ inline_data: compressed });
                    }
                }

                if (pastedText) {
                    extractedTexts.push(`【貼上之文字內容】\n${pastedText}`);
                }

                const systemInstruction = `你是台灣身心障礙社區日間作業所（瑞翔社區日間作業所）的專業社工與教保員紀錄整理助手。
請閱讀使用者提供的 Word 紀錄、文字或紙本照片，將內容依「每一位服務使用者」拆分整理成標準的《服務觀察紀錄表》JSON 格式。

請嚴格遵守以下規則：
1. 若內容提到多位服務使用者（例如高齊、育萱、芷嫻、祐豪、宇彤等），請為「每一位」各產出一筆獨立紀錄（注意：若內文以姓氏＋○如「高○、育○、芷○、祐○、宇○」表示，且同文件他處有全名如「高齊、育萱、芷嫻、祐豪、宇彤」，請將該人的 serviceTarget 填為全名；若全篇都只有代號則保留該代號）。
2. 隱私遮蔽原則：在「某一位」服務使用者的紀錄內文（dailyItems、peerItems、manualAbcIndex、summaryAnalysis、longTermStrategy）中，提到「其他」同儕時，一律以「姓氏或名第一字＋○」（例如：宇○、祐○、芷○、高○、育○）呈現，不可寫出其他人的全名！
3. 日期推算：若僅寫月/日（例如 11/23、11/24），請以西元 ${defaultYear} 年補齊為 YYYY-MM-DD（如 ${defaultYear}-11-23）。
4. 零重複原則：重大情緒衝突（打人、摔東西、丟物品、大聲叫喊斥責、威脅言語等）請以 1～2 句精簡摘要放入 manualAbcIndex，不要把整個 ABC 過程重複複製貼到每一欄。
5. dailyItems[].domain 必須嚴格從以下擇一：${DAILY_DOMAINS.join('、')}。
6. dailyItems[].tag 必須嚴格從以下擇一：${DAILY_TAGS.join('、')}。
7. peerItems[].relationType 必須嚴格從以下擇一：${PEER_RELATIONS.join('、')}。
8. notifyStatus 陣列元素必須嚴格從以下擇一或複選：${NOTIFY_OPTIONS.join('、')}（若有重大衝突請包含「已在情緒表通報」，無則填「不需通報」）。
9. 請忠於原文事實，不要捏造原文沒發生的事件，但可將原文括號內的觀察心得整理進 note、peerItems.strategy、summaryAnalysis 與 longTermStrategy。

請只回傳合法的 JSON 物件，結構如下：
{
  "records": [
    {
      "serviceTarget": "服務使用者姓名",
      "periodStart": "YYYY-MM-DD",
      "periodEnd": "YYYY-MM-DD",
      "manualAbcIndex": "若有重大衝突寫簡短一行索引，無則空字串",
      "dailyItems": [
        { "dateSlot": "11/23 上午", "domain": "作業參與", "tag": "優勢維持", "fact": "客觀事實", "note": "備註或空字串" }
      ],
      "peerItems": [
        { "peerName": "宇○", "relationType": "正向連結", "fact": "日常互動事實", "strategy": "引導或機會教育策略" }
      ],
      "healthContext": "近期身心或環境背景（無則空字串）",
      "summaryAnalysis": "整期綜合分析",
      "longTermStrategy": "1. ...\n2. ...\n3. ...",
      "notifyStatus": ["不需通報"]
    }
  ]
}`;

                const promptText = systemInstruction + (extractedTexts.length ? `\n\n以下是紀錄內容：\n\n${extractedTexts.join('\n\n---\n\n')}` : '\n\n請直接辨識並整理附圖／附件中的觀察紀錄內容。');
                parts.unshift({ text: promptText });

                // 動態向 Google 查詢此 API Key 目前實際可用的最新 Gemini 模型清單
                let discoveredModels = [];
                let discoveryNetError = false;
                try {
                    wordParseStatus.textContent = '🔍 步驟 2/3：正在查詢 Google 目前最新可用的 Gemini 模型...';
                    discoveredModels = await discoverGeminiModelsForKey(apiKey);
                } catch (e) {
                    console.warn('查詢可用模型清單失敗:', e);
                    if (e.status === 400 || e.status === 401 || e.status === 403 || /API[_ ]?key/i.test(String(e.message || ''))) {
                        throw new Error(`API 金鑰無效或無權限：${e.message}`);
                    }
                    if (e.name === 'AbortError' || /Failed to fetch|NetworkError/i.test(String(e.message || ''))) {
                        discoveryNetError = true;
                    }
                }

                const fallbackDefaults = [
                    'gemini-3.8-flash',
                    'gemini-flash-latest',
                    'gemini-2.5-flash-lite',
                    'gemini-2.5-flash'
                ];
                const modelCandidates = discoveredModels.length > 0
                    ? discoveredModels
                    : fallbackDefaults;

                let result = null;
                let usedModel = '';
                let lastErrorMsg = '';
                const failedModels = [];

                const requestModelOnce = async (modelName, disableThinking) => {
                    const genConfig = {
                        responseMimeType: 'application/json',
                        temperature: 0.2
                    };
                    if (disableThinking) {
                        genConfig.thinkingConfig = { thinkingBudget: 0 };
                    }
                    return await fetchWithTimeout(
                        `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(modelName)}:generateContent?key=${encodeURIComponent(apiKey)}`,
                        {
                            method: 'POST',
                            headers: { 'Content-Type': 'application/json' },
                            body: JSON.stringify({
                                contents: [{ parts }],
                                generationConfig: genConfig
                            })
                        },
                        90000
                    );
                };

                for (let mIdx = 0; mIdx < modelCandidates.length; mIdx++) {
                    const modelName = modelCandidates[mIdx];
                    let elapsedSec = 0;
                    const baseMsg = mIdx === 0
                        ? `🤖 步驟 3/3：正在呼叫 ${modelName} 快速解析中`
                        : `🔄 自動切換模型 ${modelName} 解析中`;
                    wordParseStatus.textContent = `${baseMsg}（請稍候，約需 10～30 秒）...`;
                    const tickTimer = setInterval(() => {
                        elapsedSec += 1;
                        wordParseStatus.textContent = `${baseMsg}（已等待 ${elapsedSec} 秒，請勿關閉視窗）...`;
                    }, 1000);

                    let response;
                    try {
                        response = await requestModelOnce(modelName, true);
                        // 若該模型不支援 thinkingBudget: 0（回傳 400），立即改以預設設定重試同一個模型
                        if (response.status === 400) {
                            let peekMsg = '';
                            try {
                                const j = await response.clone().json();
                                peekMsg = j.error?.message || '';
                            } catch (e) {}
                            if (/thinking|budget|unknown name/i.test(peekMsg)) {
                                response = await requestModelOnce(modelName, false);
                            }
                        }
                    } catch (netErr) {
                        clearInterval(tickTimer);
                        const reason = netErr.name === 'AbortError' ? '逾時(90s)' : '連線中斷';
                        lastErrorMsg = netErr.message || reason;
                        failedModels.push(`${modelName}(${reason})`);
                        continue;
                    }
                    clearInterval(tickTimer);

                    if (response.ok) {
                        result = await response.json();
                        usedModel = modelName;
                        break;
                    }

                    let errMsg = `HTTP ${response.status}`;
                    try {
                        const errJson = await response.json();
                        errMsg = errJson.error?.message || errMsg;
                    } catch (e) {}
                    lastErrorMsg = errMsg;
                    failedModels.push(`${modelName}(${response.status})`);

                    const isAuthError = response.status === 401 || response.status === 403 || /API[_ ]?key/i.test(errMsg);
                    if (isAuthError) {
                        throw new Error(`API 金鑰驗證失敗：${errMsg}`);
                    }

                    const canFallback = response.status === 429 || response.status === 503 || response.status === 500 || response.status === 502 || response.status === 504 || response.status === 404 || response.status === 400 || /high demand|overload|unavailable|quota|not found|limit/i.test(errMsg);
                    if (!canFallback) {
                        throw new Error(errMsg);
                    }
                }

                if (!result) {
                    if (discoveryNetError && failedModels.every(s => s.includes('連線中斷') || s.includes('逾時'))) {
                        throw new Error(`目前瀏覽器無法連上 Google Gemini API（${failedModels.join(' → ')}），可能是公司網路／防火牆阻擋或圖片過多。建議：1) 改傳 Word 檔（.docx）並點「⚡ 免連網本機解析」；2) 一次改傳 1～2 張照片或改連手機熱點；3) 點上方「🔌 測試連線」確認網路狀態。`);
                    }
                    throw new Error(`已依序嘗試 ${failedModels.join(' → ')} 均無法完成（最後訊息：${lastErrorMsg}）。若是照片多張可先分批每次傳 1～2 張，或傳 Word 檔用「⚡ 免連網本機解析」。`);
                }

                const rawOut = result.candidates?.[0]?.content?.parts?.[0]?.text || '';
                const cleaned = rawOut.replace(/^```json\s*/i, '').replace(/```\s*$/i, '').trim();
                const parsedObj = JSON.parse(cleaned);
                const list = Array.isArray(parsedObj) ? parsedObj : (Array.isArray(parsedObj.records) ? parsedObj.records : []);

                if (list.length === 0) {
                    throw new Error('AI 未能從檔案中辨識出任何服務觀察紀錄，請確認檔案內容是否清晰完整。');
                }

                aiParsedRecords = list.map((item, idx) => normalizeParsedObsRecord(item, idx, defaultRecorder));
                wordParseStatus.style.background = '#e6f6ec';
                wordParseStatus.style.color = '#1e7e34';
                wordParseStatus.textContent = `✅ 解析成功（使用模型：${usedModel}）！共整理出 ${aiParsedRecords.length} 位服務使用者的紀錄，請在下方預覽確認後一鍵存入。`;
                renderParsedResultCards();
            } catch (err) {
                console.error('AI 解析 Word/照片失敗:', err);
                wordParseStatus.style.background = '#fdecea';
                wordParseStatus.style.color = '#a71d2a';
                wordParseStatus.textContent = `❌ 解析失敗：${err.message || err}`;
            } finally {
                runWordAiParseBtn.disabled = false;
                runWordAiParseBtn.textContent = '✨ AI 解析（支援 Word／照片／PDF）';
            }
        });
    }

    // =========================================================================
    // 免連網本機解析（專為 Word .docx 與純文字設計，不依賴任何外部 API）
    // =========================================================================
    const parseObservationLocally = (fullText, defaultYear, defaultRecorder) => {
        const knownTargets = new Map();
        // 從現有資料庫學習已知服務使用者全名（例如 高齊 -> 高○）
        const addKnownName = (fullName) => {
            const clean = String(fullName || '').trim();
            if (clean.length >= 2 && clean.length <= 4 && /^[\u4e00-\u9fff]+$/.test(clean)) {
                knownTargets.set(clean[0] + '○', clean);
                if (clean.length === 3) {
                    knownTargets.set(clean[1] + '○', clean);
                }
            }
        };
        comprehensiveRecords.forEach(r => addKnownName(r.serviceTarget));
        observationRecords.forEach(r => addKnownName(r.serviceTarget));
        ['高齊', '育萱', '芷嫻', '祐豪', '宇彤'].forEach(addKnownName);

        // 也偵測內文中出現的「X○」代號
        const aliasMatches = fullText.match(/[\u4e00-\u9fff][○◯〇]/g) || [];
        const activePeople = new Map(); // fullName -> { aliases: Set, dates: Set, dailyItems: [], peerMap: Map, abcNotes: [] }

        const resolveToPerson = (token) => {
            const norm = token.replace(/[◯〇]/g, '○');
            if (knownTargets.has(norm)) return knownTargets.get(norm);
            return norm;
        };

        // 先找出內文提及的所有人
        const ensurePerson = (name) => {
            if (!activePeople.has(name)) {
                const aliases = new Set([name]);
                for (const [al, full] of knownTargets.entries()) {
                    if (full === name) aliases.add(al);
                }
                if (name.length >= 2 && !name.endsWith('○')) {
                    aliases.add(name[0] + '○');
                }
                activePeople.set(name, {
                    name,
                    aliases: Array.from(aliases),
                    dates: new Set(),
                    dailyItems: [],
                    peerMap: new Map(),
                    abcNotes: [],
                    notes: []
                });
            }
            return activePeople.get(name);
        };

        aliasMatches.forEach(al => ensurePerson(resolveToPerson(al)));
        for (const full of new Set(knownTargets.values())) {
            if (fullText.includes(full)) ensurePerson(full);
        }

        if (activePeople.size === 0) {
            return [];
        }

        const lines = fullText.split(/\r?\n/).map(l => l.trim()).filter(Boolean);
        let currentDateIso = formatIsoDate(new Date());
        let currentDateLabel = '';
        let currentSection = '';
        let inPeerSection = false;
        let currentPeerHeader = null; // [personA, personB]

        const detectDomain = (text) => {
            if (/打掃|清潔|拖地|掃地|廚房|玻璃屋/.test(text)) return '清潔／責任分工';
            if (/班會|聯絡簿|提問|分享|菜單/.test(text)) return '班會／團體參與';
            if (/午餐|用餐|吃飯|整理個人物品|平板|自理/.test(text)) return '生活自理';
            if (/紙張|盒子|身後|歸還|界線|碰撞|借|拿取/.test(text)) return '物品與個人界線';
            if (/書寫|寫字|作業|金紙|橡皮筋|直尺/.test(text)) return '作業參與';
            return '其他';
        };

        const detectTag = (text) => {
            if (/頭痛|不舒服|哭泣|生氣|情緒/.test(text) && !/大聲|摔|丟|殺|死/.test(text)) return '身心前兆';
            if (/提升|進步|降低|主動選擇|解決問題|逐漸建立|大幅下降/.test(text)) return '進步亮點';
            if (/斥責|叫喊|摔|丟|碰撞|不穩定|退回|界線|提醒|未明確|不知道|拒絕/.test(text)) return '需日常引導';
            return '優勢維持';
        };

        const maskOthers = (text, selfName) => {
            let out = text;
            for (const [otherName] of activePeople.entries()) {
                if (otherName === selfName || otherName.endsWith('○')) continue;
                const masked = otherName[0] + '○';
                out = out.split(otherName).join(masked);
            }
            return out;
        };

        const findMentionedPeople = (text) => {
            const found = [];
            for (const [name, p] of activePeople.entries()) {
                if (p.aliases.some(al => text.includes(al))) {
                    found.push(name);
                }
            }
            return found;
        };

        lines.forEach(line => {
            // 日期偵測，例如 11/23、11/24、115/11/23、2026-11-23
            const dateMatch = line.match(/(?:(\d{3,4})[\/\-年])?(\d{1,2})[\/\-月](\d{1,2})/);
            if (dateMatch && line.length < 40) {
                let y = defaultYear;
                if (dateMatch[1]) {
                    const rawY = Number(dateMatch[1]);
                    y = rawY < 1911 ? rawY + 1911 : rawY;
                }
                const m = String(Number(dateMatch[2])).padStart(2, '0');
                const d = String(Number(dateMatch[3])).padStart(2, '0');
                currentDateIso = `${y}-${m}-${d}`;
                currentDateLabel = `${Number(dateMatch[2])}/${Number(dateMatch[3])}`;
                if (/同儕互動/.test(line)) inPeerSection = true;
                else if (/服務觀察/.test(line)) inPeerSection = false;
                return;
            }

            // 章節標題偵測
            if (/^[一二三四五六七八九十]+[、.]/.test(line)) {
                currentSection = line.replace(/^[一二三四五六七八九十]+[、.]\s*/, '');
                inPeerSection = /同儕互動/.test(currentSection);
                currentPeerHeader = null;
                return;
            }

            // 同儕子標題偵測，例如「育○與祐○：」「高○與其他成員：」
            if (inPeerSection) {
                const pairMatch = line.match(/^[\s>➢•\-]*([^\s：:]+)[與和跟]([^\s：:]+)[：:]?$/);
                if (pairMatch) {
                    const p1List = findMentionedPeople(pairMatch[1]);
                    const p2List = findMentionedPeople(pairMatch[2]);
                    currentPeerHeader = { p1: p1List[0] || null, p2: p2List[0] || null };
                    return;
                }
            }

            const cleanLine = line.replace(/^[➢•\-\*\d]+[.\s、]*/, '').trim();
            if (!cleanLine || cleanLine.length < 4) return;

            const mentioned = findMentionedPeople(cleanLine);
            if (inPeerSection && currentPeerHeader && currentPeerHeader.p1) {
                const p1 = currentPeerHeader.p1;
                const p2 = currentPeerHeader.p2 || mentioned.find(n => n !== p1);
                if (p1 && p2 && activePeople.has(p1) && activePeople.has(p2)) {
                    const relType = /制止|提醒|界線|勾手|老婆|衝突|摔|丟/.test(cleanLine)
                        ? '界線磨合'
                        : (/未明確|拒絕|練習/.test(cleanLine) ? '需引導協助' : '正向連結');
                    const addPeerInfo = (owner, other) => {
                        const personObj = activePeople.get(owner);
                        const otherMask = other.endsWith('○') ? other : (other[0] + '○');
                        const prev = personObj.peerMap.get(otherMask) || { peerName: otherMask, relationType: relType, fact: '', strategy: '' };
                        const parenMatch = cleanLine.match(/[（(]([^）)]+)[）)]/);
                        const factPart = maskOthers(cleanLine.replace(/[（(][^）)]+[）)]/g, '').trim(), owner);
                        const stratPart = parenMatch ? maskOthers(parenMatch[1].trim(), owner) : '';
                        prev.fact = prev.fact ? `${prev.fact} ${factPart}` : factPart;
                        if (stratPart) prev.strategy = prev.strategy ? `${prev.strategy}；${stratPart}` : stratPart;
                        personObj.peerMap.set(otherMask, prev);
                    };
                    addPeerInfo(p1, p2);
                    addPeerInfo(p2, p1);
                    return;
                }
            }

            if (mentioned.length === 0) return;

            const parenMatch = cleanLine.match(/[（(]([^）)]+)[）)]/);
            const mainFactRaw = cleanLine.replace(/[（(][^）)]+[）)]/g, '').trim();
            const noteRaw = parenMatch ? parenMatch[1].trim() : '';
            const isMajorAbc = /大聲斥責|大聲叫喊|摔於地面|丟向|殺死|去死|威脅/.test(cleanLine);
            const domain = detectDomain(currentSection + ' ' + cleanLine);
            const tag = detectTag(cleanLine);
            const slot = [currentDateLabel, currentSection.includes('上午') ? '上午' : (currentSection.includes('下午') ? '下午' : (currentSection.includes('午餐') ? '午餐' : ''))]
                .filter(Boolean).join(' ') || currentDateLabel || '當日';

            mentioned.forEach(personName => {
                const p = activePeople.get(personName);
                p.dates.add(currentDateIso);
                const maskedFact = maskOthers(mainFactRaw, personName);
                const maskedNote = noteRaw ? maskOthers(noteRaw, personName) : '';
                if (isMajorAbc) {
                    p.abcNotes.push(`${currentDateLabel ? currentDateLabel + ' ' : ''}${maskedFact}`);
                }
                p.dailyItems.push({
                    dateSlot: slot,
                    domain,
                    tag,
                    fact: maskedFact,
                    note: maskedNote
                });
                if (maskedNote) p.notes.push(maskedNote);
            });
        });

        const results = [];
        let idx = 0;
        for (const p of activePeople.values()) {
            const sortedDates = Array.from(p.dates).sort();
            const periodStart = sortedDates[0] || formatIsoDate(new Date());
            const periodEnd = sortedDates[sortedDates.length - 1] || periodStart;
            const hasAbc = p.abcNotes.length > 0;
            results.push(normalizeParsedObsRecord({
                serviceTarget: p.name,
                recorder: defaultRecorder,
                periodStart,
                periodEnd,
                manualAbcIndex: p.abcNotes.join('；'),
                dailyItems: p.dailyItems,
                peerItems: Array.from(p.peerMap.values()),
                healthContext: '',
                summaryAnalysis: p.notes.length ? p.notes.join('；') : `本期共整理 ${p.dailyItems.length} 筆日常觀察紀錄（本機離線解析，可點「編輯」補充分析）。`,
                longTermStrategy: '',
                notifyStatus: hasAbc ? ['已在情緒表通報'] : ['不需通報']
            }, idx++, defaultRecorder));
        }
        return results;
    };

    if (runWordLocalParseBtn) {
        runWordLocalParseBtn.addEventListener('click', async () => {
            const pastedText = (aiWordRawTextInput?.value || '').trim();
            const textFiles = selectedUploadFiles.filter(f => /\.(docx|txt)$/i.test(f.name));
            const imageFiles = selectedUploadFiles.filter(f => /\.(jpg|jpeg|png|webp|pdf)$/i.test(f.name));

            if (textFiles.length === 0 && !pastedText) {
                if (imageFiles.length > 0) {
                    alert('您目前上傳的是「照片／PDF」，本機離線解析只支援 Word（.docx）或文字檔！\n\n照片辨識請點左側「✨ AI 解析」，或將照片文字貼到上方文字框即可免連網解析。');
                } else {
                    alert('請先上傳 Word 檔（.docx）、文字檔（.txt），或直接貼上觀察紀錄文字！');
                }
                return;
            }

            const defaultYear = Number(aiWordYearInput?.value) || new Date().getFullYear();
            const defaultRecorder = (aiWordRecorderInput?.value || '').trim();
            wordParseStatus.style.display = 'block';
            wordParseStatus.style.background = '#eef7f6';
            wordParseStatus.style.color = '#245f5d';
            wordParseStatus.textContent = '⚡ 正在本機直接讀取 Word／文字並依個案分類（完全不需連網）...';
            wordParsedResultsSection.style.display = 'none';

            try {
                const chunks = [];
                for (const file of textFiles) {
                    if (file.name.toLowerCase().endsWith('.docx')) {
                        chunks.push(await readDocxText(file));
                    } else {
                        chunks.push(await file.text());
                    }
                }
                if (pastedText) chunks.push(pastedText);

                const fullText = chunks.join('\n\n');
                const parsedList = parseObservationLocally(fullText, defaultYear, defaultRecorder);
                if (parsedList.length === 0) {
                    throw new Error('本機解析未能從文字中偵測到服務對象姓名（或 X○ 代號），請確認文字內包含姓名／代號，或改用「✨ AI 解析」。');
                }

                aiParsedRecords = parsedList;
                wordParseStatus.style.background = '#e6f6ec';
                wordParseStatus.style.color = '#1e7e34';
                wordParseStatus.textContent = `✅ 本機離線解析成功！完全免連網、共拆出 ${aiParsedRecords.length} 位服務使用者的紀錄，請在下方預覽確認後一鍵存入。`;
                renderParsedResultCards();
            } catch (err) {
                wordParseStatus.style.background = '#fdecea';
                wordParseStatus.style.color = '#a71d2a';
                wordParseStatus.textContent = `❌ 本機解析失敗：${err.message || err}`;
            }
        });
    }

    if (saveAllParsedObsBtn) {
        saveAllParsedObsBtn.addEventListener('click', async () => {
            const checkedIndices = Array.from(wordParsedCards.querySelectorAll('.parsed-rec-check:checked'))
                .map(el => Number(el.dataset.idx));
            if (checkedIndices.length === 0) {
                alert('請至少勾選一筆要存入的紀錄！');
                return;
            }
            const toAdd = checkedIndices.map(i => aiParsedRecords[i]).filter(Boolean);
            try {
                observationRecords = observationRecords.concat(toAdd);
                await AppStorage.saveServiceObservationRecords(observationRecords);
                await loadAllData();
                wordImportModal.close();
                switchTab('list');
                alert(`✅ 已成功將 ${toAdd.length} 筆服務觀察紀錄存入資料庫！\n（對象：${toAdd.map(r => r.serviceTarget).join('、')}）\n您現在可以直接點「🖨️ 檢視／列印」或「✏️ 編輯」。`);
            } catch (err) {
                alert('存入資料庫失敗：' + (err.message || err));
            }
        });
    }

    // =========================================================================
    // 初始化
    // =========================================================================
    await AppStorage.init();
    await loadAllData();

    if (!restoreDraftIfAny()) {
        addDailyItemRow();
        addPeerItemRow();
        setQuickRange('thisWeek');
    }
});
