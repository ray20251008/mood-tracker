document.addEventListener('DOMContentLoaded', async () => {
    const recordsTableBody = document.getElementById('recordsTableBody');
    const emptyMessage = document.getElementById('emptyMessage');
    const detailModal = document.getElementById('detailModal');
    const modalContent = document.getElementById('modalContent');
    const closeModalBtn = document.getElementById('closeModalBtn');
    const searchInput = document.getElementById('searchInput');
    const recordCountBadge = document.getElementById('recordCountBadge');
    const storageStatusBanner = document.getElementById('storageStatusBanner');
    const storageStatusText = document.getElementById('storageStatusText');
    const storageModal = document.getElementById('storageModal');
    const storageModalContent = document.getElementById('storageModalContent');
    const openStorageModalBtn = document.getElementById('openStorageModalBtn');
    const closeStorageModalBtn = document.getElementById('closeStorageModalBtn');

    let records = [];

    const escapeHtml = (str) => {
        if (str == null) return '';
        return String(str)
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;');
    };

    const refreshStorageBanner = async () => {
        const info = await AppStorage.getStatusSummary();
        if (info.isUnlimited) {
            storageStatusBanner.classList.remove('warning');
            storageStatusText.innerHTML = `✅ <strong>${escapeHtml(info.label)}</strong>｜綜合紀錄 <strong>${info.comprehensiveCount}</strong> 筆、服務觀察 <strong>${info.serviceObservationCount || 0}</strong> 筆、評估表 <strong>${info.assessmentCount}</strong> 筆｜${escapeHtml(info.capacityText)}`;
        } else {
            const nearFull = info.localStorage.percent >= 80;
            storageStatusBanner.classList.toggle('warning', nearFull);
            storageStatusText.innerHTML = `${nearFull ? '⚠️' : '💾'} <strong>${escapeHtml(info.label)}</strong>｜${escapeHtml(info.capacityText)}${nearFull ? '（其他本機網頁工具可能佔滿共用 5MB，請點右側診斷或改用「啟動大容量系統.bat」）' : ''}`;
        }
    };

    const loadRecords = async () => {
        records = await AppStorage.getComprehensiveRecords();
        renderTable();
        await refreshStorageBanner();
    };

    const renderTable = () => {
        recordsTableBody.innerHTML = '';
        const keyword = (searchInput?.value || '').trim().toLowerCase();

        // 依日期排序 (新到舊)，同日期依 id 倒序
        const sorted = [...records].sort((a, b) => {
            const diff = new Date(b.date || 0).getTime() - new Date(a.date || 0).getTime();
            if (diff !== 0) return diff;
            return (Number(b.id) || 0) - (Number(a.id) || 0);
        });

        const filtered = keyword
            ? sorted.filter(r => {
                const haystack = [
                    r.date, r.timeSlot, r.serviceTarget, r.emotion,
                    r.location, r.recorder, r.todayNote, r.tomorrowNote,
                    r.abcData?.behaviorDesc, r.abcData?.antecedentDesc
                ].filter(Boolean).join(' ').toLowerCase();
                return haystack.includes(keyword);
            })
            : sorted;

        recordCountBadge.textContent = keyword
            ? `篩選 ${filtered.length} / 共 ${records.length} 筆`
            : `共 ${records.length} 筆`;

        if (filtered.length === 0) {
            emptyMessage.textContent = keyword
                ? '找不到符合搜尋條件的紀錄。'
                : '目前尚無任何綜合觀察紀錄。';
            emptyMessage.style.display = 'block';
            return;
        }
        emptyMessage.style.display = 'none';

        filtered.forEach((record) => {
            const tr = document.createElement('tr');
            const hasAbcBadge = record.hasAbc
                ? '<span class="badge">有紀錄</span>'
                : '<span style="color:#999;">無</span>';

            tr.innerHTML = `
                <td>${escapeHtml(record.date)} ${escapeHtml(record.timeSlot)}</td>
                <td>${escapeHtml(record.serviceTarget)}</td>
                <td>${escapeHtml(record.emotion)}</td>
                <td>${escapeHtml(record.location)}</td>
                <td>${hasAbcBadge}</td>
                <td>${escapeHtml(record.recorder)}</td>
                <td>
                    <button class="btn-small" onclick="viewDetail('${escapeHtml(String(record.id))}')" style="background-color: #2b7a78;">查看內容</button>
                    <button class="btn-small btn-danger" onclick="deleteRecord('${escapeHtml(String(record.id))}')">刪除</button>
                </td>
            `;
            recordsTableBody.appendChild(tr);
        });
    };

    window.viewDetail = (id) => {
        const record = records.find(r => String(r.id) === String(id));
        if (!record) return;

        let html = `
            <h4 style="color:var(--primary-color);">一、基本與日常狀況</h4>
            <div class="detail-item"><span class="detail-label">服務對象</span> ${escapeHtml(record.serviceTarget)}</div>
            <div class="detail-item"><span class="detail-label">記錄者</span> ${escapeHtml(record.recorder)}</div>
            <div class="detail-item"><span class="detail-label">日期/時段</span> ${escapeHtml(record.date)} ${escapeHtml(record.timeSlot)}</div>
            <div class="detail-item"><span class="detail-label">地點</span> ${escapeHtml(record.location)}</div>
            <div class="detail-item"><span class="detail-label">整體情緒</span> ${escapeHtml(record.emotion)}</div>
            <div class="detail-item"><span class="detail-label">觀察狀況</span> ${record.observed && record.observed.length ? escapeHtml(record.observed.join(', ')) : '無'}</div>
            <div class="detail-item"><span class="detail-label">大叫次數</span> ${escapeHtml(record.screamCount || 0)} 次 (課程: ${escapeHtml(record.className || '無')})</div>
            
            <h4 style="color:var(--primary-color); margin-top:15px;">二、作業與支持策略</h4>
            <div class="detail-item"><span class="detail-label">上午表現</span> 坐定:${escapeHtml(record.morningSit || '-')} / 參與:${escapeHtml(record.morningPart || '-')} / 互動:${escapeHtml(record.morningInteract || '-')}</div>
            <div class="detail-item"><span class="detail-label">下午表現</span> 坐定:${escapeHtml(record.afternoonSit || '-')} / 參與:${escapeHtml(record.afternoonPart || '-')} / 互動:${escapeHtml(record.afternoonInteract || '-')}</div>
            <div class="detail-item"><span class="detail-label">支持策略</span> ${record.strategy && record.strategy.length ? escapeHtml(record.strategy.join(', ')) : '無'}</div>
            <div class="detail-item"><span class="detail-label">策略效果</span> ${escapeHtml(record.effect || '無')}</div>
            <div class="detail-item"><span class="detail-label">今天特別紀錄</span> <span style="white-space:pre-wrap;">${escapeHtml(record.todayNote || '無')}</span></div>
            <div class="detail-item"><span class="detail-label">明天注意事項</span> <span style="white-space:pre-wrap;">${escapeHtml(record.tomorrowNote || '無')}</span></div>
        `;

        if (record.hasAbc && record.abcData) {
            const abc = record.abcData;
            html += `
                <div class="abc-section">
                    <h4 style="color:#d9534f; margin-top:0;">三、重大行為 ABC 詳細紀錄</h4>
                    <div class="detail-item"><span class="detail-label">行為問題類別</span> ${abc.behaviorCategory && abc.behaviorCategory.length ? escapeHtml(abc.behaviorCategory.join(', ')) : '無'}</div>
                    <div class="detail-item"><span class="detail-label">發生時間</span> ${escapeHtml(abc.abcTime || '無')}</div>
                    <div class="detail-item"><span class="detail-label">前事類別</span> ${escapeHtml(abc.antecedentType || '無')}</div>
                    <div class="detail-item"><span class="detail-label">前事描述</span> ${escapeHtml(abc.antecedentDesc || '無')}</div>
                    <div class="detail-item"><span class="detail-label">先兆</span> ${escapeHtml(abc.precursorDesc || '無')}</div>
                    <div class="detail-item"><span class="detail-label">行為描述</span> ${escapeHtml(abc.behaviorDesc || '無')}</div>
                    <div class="detail-item"><span class="detail-label">持續時間/強度</span> ${escapeHtml(abc.duration || '無')} / ${escapeHtml(abc.intensity || '無')}</div>
                    <div class="detail-item"><span class="detail-label">處理方式</span> ${abc.handlingMethod && abc.handlingMethod.length ? escapeHtml(abc.handlingMethod.join(', ')) : '無'}</div>
                    <div class="detail-item"><span class="detail-label">結果反應</span> ${escapeHtml(abc.result || '無')}</div>
                    <div class="detail-item"><span class="detail-label">功能(獲得)</span> ${abc.functionGain && abc.functionGain.length ? escapeHtml(abc.functionGain.join(', ')) : '無'}</div>
                    <div class="detail-item"><span class="detail-label">功能(逃避)</span> ${abc.functionEscape && abc.functionEscape.length ? escapeHtml(abc.functionEscape.join(', ')) : '無'}</div>
                </div>
            `;
        } else {
            html += `
                <div style="margin-top:20px; padding: 15px; background-color: #f9f9f9; text-align:center; color: #888; border-radius: 6px;">
                    今日無重大行為 ABC 紀錄
                </div>
            `;
        }

        modalContent.innerHTML = html;
        detailModal.showModal();
    };

    window.deleteRecord = async (id) => {
        if (confirm('確定要刪除這筆綜合紀錄嗎？')) {
            records = records.filter(r => String(r.id) !== String(id));
            await AppStorage.saveComprehensiveRecords(records);
            renderTable();
            await refreshStorageBanner();
        }
    };

    closeModalBtn.addEventListener('click', () => {
        detailModal.close();
    });

    if (searchInput) {
        searchInput.addEventListener('input', renderTable);
    }

    // === 儲存空間診斷視窗 ===
    const renderStorageModal = async () => {
        const info = await AppStorage.getStatusSummary();
        const ls = info.localStorage;
        const pct = ls.percent;

        let rowsHtml = '';
        if (ls.items.length === 0) {
            rowsHtml = `<tr><td colspan="4" style="text-align:center; color:#888;">localStorage 目前沒有任何資料。</td></tr>`;
        } else {
            ls.items.forEach(item => {
                const tag = item.isOwn
                    ? '<span class="tag-own">本工具</span>'
                    : '<span class="tag-other">其他本機網頁工具</span>';
                const sizeText = item.kb >= 1024 ? `${(item.kb / 1024).toFixed(2)} MB` : `${item.kb} KB`;
                const safeKey = encodeURIComponent(item.key);
                rowsHtml += `
                    <tr>
                        <td style="word-break:break-all;"><strong>${escapeHtml(item.key)}</strong></td>
                        <td>${tag}</td>
                        <td>${sizeText}</td>
                        <td>
                            <button class="btn-small" style="background:#0275d8; padding:4px 8px; font-size:0.8rem;" onclick="backupLocalStorageKey('${safeKey}')">備份</button>
                            <button class="btn-small btn-danger" style="padding:4px 8px; font-size:0.8rem;" onclick="removeLocalStorageKey('${safeKey}')">清除</button>
                        </td>
                    </tr>
                `;
            });
        }

        storageModalContent.innerHTML = `
            <div style="background:#f0f7f6; padding:14px; border-radius:8px; border:1px solid #cce6e4; margin-bottom:16px;">
                <div><strong>目前儲存模式：</strong>${escapeHtml(info.label)}</div>
                <div style="margin-top:4px;"><strong>目前容量說明：</strong>${escapeHtml(info.capacityText)}</div>
                <div style="margin-top:6px; font-size:0.88rem; color:#444;">
                    💡 <strong>為什麼原本會顯示「空間已滿」？</strong><br>
                    Chrome / Edge 會讓所有從桌面直接點開（<code>file://</code>）的自製網頁工具<strong>共用同一個 5MB 的 localStorage</strong>。即使本工具 100 筆紀錄只需要約 0.2 MB，只要其他工具佔滿了這 5MB，就會顯示空間已滿。<br>
                    ✅ 現在本工具已升級支援 <strong>IndexedDB 大容量模式</strong>，而且資料夾中也新增了 <strong><code>啟動大容量系統.bat</code></strong>（點兩下即可將資料直接存進電腦硬碟 <code>data/database.json</code>，存 100 筆、1,000 筆甚至上萬筆都完全不會滿！）。
                </div>
            </div>

            <h4 style="color:var(--primary-color); margin-bottom:6px;">瀏覽器本機共用空間 (localStorage) 佔用明細</h4>
            <div style="font-size:0.9rem; color:#555;">
                目前共用空間合計：<strong>${ls.totalMB} MB</strong> / 約 ${ls.limitMB} MB（${pct}%）
            </div>
            <div class="progress-track">
                <div class="progress-fill ${pct >= 80 ? 'danger' : ''}" style="width:${pct}%"></div>
            </div>
            <p style="font-size:0.85rem; color:#777; margin-bottom:10px;">
                ※ 若發現「其他本機網頁工具」的項目佔用過大空間，建議先點「備份」下載保存後，再決定是否清除。
            </p>
            <div style="overflow-x:auto;">
                <table style="min-width:520px; font-size:0.88rem;">
                    <thead>
                        <tr>
                            <th>資料名稱 (Key)</th>
                            <th>來源分類</th>
                            <th>佔用大小</th>
                            <th>操作</th>
                        </tr>
                    </thead>
                    <tbody>${rowsHtml}</tbody>
                </table>
            </div>
        `;
    };

    window.backupLocalStorageKey = (encodedKey) => {
        const key = decodeURIComponent(encodedKey);
        const val = localStorage.getItem(key) || '';
        const dateStr = new Date().toISOString().split('T')[0];
        AppStorage.downloadJSON(val, `localStorage備份_${key}_${dateStr}.json`);
    };

    window.removeLocalStorageKey = async (encodedKey) => {
        const key = decodeURIComponent(encodedKey);
        if (!confirm(`確定要從瀏覽器 localStorage 清除「${key}」嗎？\n\n⚠️ 提醒：如果這是其他工具的資料，建議先點「備份」下載保存再清除！`)) {
            return;
        }
        localStorage.removeItem(key);
        await renderStorageModal();
        await loadRecords();
    };

    openStorageModalBtn.addEventListener('click', async () => {
        await renderStorageModal();
        storageModal.showModal();
    });

    closeStorageModalBtn.addEventListener('click', () => {
        storageModal.close();
    });

    // === 匯出 / 匯入完整備份 (JSON) ===
    document.getElementById('exportJsonBtn').addEventListener('click', async () => {
        await AppStorage.exportAllBackup();
    });

    const importJsonInput = document.getElementById('importJsonInput');
    document.getElementById('importJsonBtn').addEventListener('click', () => {
        importJsonInput.value = '';
        importJsonInput.click();
    });

    importJsonInput.addEventListener('change', async (e) => {
        const file = e.target.files?.[0];
        if (!file) return;
        try {
            const text = await file.text();
            const result = await AppStorage.importBackup(text, false);
            await loadRecords();
            alert(
                `匯入完成！\n` +
                `• 綜合觀察紀錄：新增 ${result.addedComprehensive} 筆（目前共 ${result.totalComprehensive} 筆）\n` +
                `• 服務觀察紀錄：新增 ${result.addedServiceObservation || 0} 筆（目前共 ${result.totalServiceObservation || 0} 筆）\n` +
                `• 接案評估表：新增 ${result.addedAssessment} 筆（目前共 ${result.totalAssessment} 筆）`
            );
        } catch (err) {
            alert('匯入失敗，請確認檔案為正確的 JSON 備份檔：' + err.message);
        }
    });

    // === 清空所有紀錄 ===
    document.getElementById('clearAllBtn').addEventListener('click', async () => {
        if (confirm('警告：確定要清空所有紀錄嗎？此動作無法復原！（建議先點「匯出備份 (JSON)」保存）')) {
            records = [];
            await AppStorage.saveComprehensiveRecords(records);
            renderTable();
            await refreshStorageBanner();
        }
    });

    // === 匯出 CSV ===
    document.getElementById('exportCsvBtn').addEventListener('click', () => {
        if (records.length === 0) {
            alert('目前沒有資料可以匯出！');
            return;
        }

        let csvContent = '\uFEFF';
        csvContent += "日期,時段,服務對象,記錄者,地點,整體情緒,觀察狀況,大叫次數,支持策略,策略效果,今日特別紀錄,明日注意事項,是否有ABC,ABC發生時間,行為類別,前事類別,前事描述,先兆,行為描述,持續時間,強度,處理方式,結果反應,功能(獲得),功能(逃避)\n";

        records.forEach(r => {
            const escapeQuotes = (str) => {
                if (!str) return '""';
                return '"' + String(str).replace(/"/g, '""').replace(/\n/g, ' ') + '"';
            };

            let row = [
                r.date, r.timeSlot, r.serviceTarget, r.recorder, r.location, r.emotion,
                r.observed ? r.observed.join(';') : '',
                r.screamCount,
                r.strategy ? r.strategy.join(';') : '',
                r.effect, r.todayNote, r.tomorrowNote,
                r.hasAbc ? '是' : '否'
            ];

            if (r.hasAbc && r.abcData) {
                const a = r.abcData;
                row = row.concat([
                    a.abcTime,
                    a.behaviorCategory ? a.behaviorCategory.join(';') : '',
                    a.antecedentType, a.antecedentDesc, a.precursorDesc,
                    a.behaviorDesc, a.duration, a.intensity,
                    a.handlingMethod ? a.handlingMethod.join(';') : '',
                    a.result,
                    a.functionGain ? a.functionGain.join(';') : '',
                    a.functionEscape ? a.functionEscape.join(';') : ''
                ]);
            } else {
                row = row.concat(['', '', '', '', '', '', '', '', '', '', '', '']);
            }

            csvContent += row.map(escapeQuotes).join(',') + "\n";
        });

        const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement("a");
        link.setAttribute("href", url);
        link.setAttribute("download", `綜合情緒行為紀錄_${new Date().toISOString().split('T')[0]}.csv`);
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
    });

    await AppStorage.init();
    await loadRecords();
});
