            var postProjectCreateFlow = {
                active: false,
                projectId: 0,
                projectName: '',
                dataMode: 'qbo_after',
                previousActiveProjectId: 0,
                step: null,
                importCompleted: false,
                purposeCheckInFlight: false,
                postCreateCsvImportInFlight: false,
                copyPurposes: null,
                copyChats: null,
                copyCategories: false,
                overwriteBlankPurposes: false,
                hasPriorProjects: false,
                vendorCount: 0,
                orgMemberCount: typeof TEAM_MEMBERS_COUNT === 'number' ? TEAM_MEMBERS_COUNT : 1,
                includeQboConnect: false,
                visibleSteps: [],
                tourIndex: 0
            };
            var QBO_ORG_CONNECTED = <?php echo !empty($qbo_status['connected']) ? 'true' : 'false'; ?>;
            var POST_CREATE_FLOW_STORAGE_KEY = 'savvy_post_create_qbo_flow';
            var WIZARD_TOUR_STORAGE_PREFIX = 'savvy_wizard_tour_done_';

            var WIZARD_STEP_DEFS = [
                { id: 'name', label: 'Name' },
                { id: 'qbo_connect', label: 'QuickBooks' },
                { id: 'qbo_range', label: 'Retrieve' },
                { id: 'qbo_import', label: 'Import' },
                { id: 'purposes', label: 'Purposes' },
                { id: 'chats', label: 'Chats' },
                { id: 'review', label: 'Review' },
                { id: 'tour', label: 'Tour' },
                { id: 'invite', label: 'Invite' },
                { id: 'done', label: 'Done' }
            ];

            var WIZARD_COACH_STEPS = [
                {
                    selector: 'th.select-row',
                    text: 'Select rows for bulk actions. The header checkbox applies to filtered rows on this view.'
                },
                {
                    selector: 'th.account-col',
                    text: 'Account name. Editable.'
                },
                {
                    selector: 'th.vendor-name',
                    text: 'Vendor name. Editable.'
                },
                {
                    selector: 'th.cost-per-period',
                    text: 'Enter the $ amount for the selected frequency. Approximate ranges come from imported historical transactions.'
                },
                {
                    selector: 'th.frequency',
                    text: 'Saver estimated each vendor’s payment frequency. Review and adjust as needed.'
                },
                {
                    selector: 'th.annual-cost',
                    text: 'Yearly spend from Cost × Frequency. Sort to surface the largest line items.'
                },
                {
                    selector: 'th.manager-col',
                    text: 'Who owns this spend. On confidential rows, only the owner (and admins) can change status.'
                },
                {
                    selector: 'th.visibility-col',
                    text: 'Vendors import as confidential. Invited users can’t see confidential data—set visibility to Public to show the vendor row.'
                },
                {
                    selector: 'th.row-status',
                    text: 'Status tracks review, cancellation, and renegotiation decisions for each vendor.'
                },
                {
                    selector: 'th.row-status',
                    text: 'Pending: not reviewed yet, or no decision recorded—use this until the team classifies the vendor.'
                },
                {
                    selector: 'th.row-status',
                    text: 'Question: needs a follow-up (stakeholder input, clarification, or discussion) before you commit to keep or cancel.'
                },
                {
                    selector: 'th.row-status',
                    text: 'Unknown: not enough context to decide—purpose, owner, or numbers are unclear.'
                },
                {
                    selector: 'th.row-status',
                    text: 'Keep: reviewed and you plan to continue this vendor or spend; no cancellation in progress.'
                },
                {
                    selector: 'th.row-status',
                    text: 'Mark for Cancellation: decision is to cancel; use the date field to track the target end. Open the AI guidance button for cancellation steps.'
                },
                {
                    selector: 'th.row-status',
                    text: 'Cancelled: cancellation is complete (or the contract ended); treat this spend as off for forward-looking savings.'
                },
                {
                    selector: 'th.row-status',
                    text: 'Mark for Renegotiation: you plan to renegotiate. Use the date under status for when you intend to finish. Open the AI guidance button for negotiation tips.'
                },
                {
                    selector: 'th.row-status',
                    text: 'Renegotiated: renegotiation is complete. Enter the annual savings; that amount is added to Confirmed Annual Savings.'
                },
                {
                    selector: '#togglePurposeColumnBtn',
                    text: 'This is what AI described for the vendor—edit it to what makes more sense to you.',
                    ensurePurposeVisible: true
                },
                {
                    selector: 'th.vendor-chat-col',
                    text: 'Chat with other members of this project.'
                },
                {
                    selector: '#costCalculatorGrid th.account-col .vendor-col-filter-btn',
                    text: 'Use the filter icon to narrow columns (checkboxes or vendor name search). Filters apply across pages.'
                },
                {
                    selector: '#costCalculatorGrid th.account-col .vendor-col-sort-btn',
                    text: 'Use the sort icon to order a column ascending or descending. Click again to flip direction.'
                },
                {
                    selector: '#costCalculatorGrid tbody tr:not([hidden]) .vendor-raw-btn',
                    text: 'These are this vendor’s QuickBooks transactions. Use them to update the cost and frequency columns.'
                },
                {
                    selector: '.cost-calculator-actions > .add-row-btn',
                    text: 'Add Row creates a blank vendor line you can fill in manually when something is missing from import.'
                }
            ];
            var wizardCoachScrollBound = false;
            var wizardCoachSyncHandler = null;

            function isPostCreateUploadWaiting() {
                return postProjectCreateFlow.active && (
                    postProjectCreateFlow.step === 'upload_waiting_import'
                    || postProjectCreateFlow.step === 'qbo_waiting_sync'
                    || postProjectCreateFlow.step === 'qbo_range'
                    || postProjectCreateFlow.step === 'qbo_import'
                );
            }

            function isPostCreateQboWaiting() {
                return postProjectCreateFlow.active && (
                    postProjectCreateFlow.step === 'qbo_waiting_sync'
                    || postProjectCreateFlow.step === 'qbo_range'
                    || postProjectCreateFlow.step === 'qbo_import'
                );
            }

            function isPostCreateCsvModalId(modalId) {
                return modalId === 'appModalCsvAccounts' || modalId === 'appModalCsvMapping' || modalId === 'appModalQboDateRange';
            }

            function savePostCreateFlowToSessionStorage() {
                try {
                    sessionStorage.setItem(POST_CREATE_FLOW_STORAGE_KEY, JSON.stringify({
                        active: true,
                        projectId: postProjectCreateFlow.projectId,
                        projectName: postProjectCreateFlow.projectName,
                        previousActiveProjectId: postProjectCreateFlow.previousActiveProjectId,
                        step: 'qbo_range',
                        dataMode: postProjectCreateFlow.dataMode || 'qbo_after'
                    }));
                } catch (e) {}
            }

            function loadPostCreateFlowFromSessionStorage() {
                try {
                    var raw = sessionStorage.getItem(POST_CREATE_FLOW_STORAGE_KEY);
                    if (!raw) return null;
                    var data = JSON.parse(raw);
                    return data && typeof data === 'object' ? data : null;
                } catch (e) {
                    return null;
                }
            }

            function clearPostCreateFlowSessionStorage() {
                try { sessionStorage.removeItem(POST_CREATE_FLOW_STORAGE_KEY); } catch (e) {}
            }

            function wizardTourStorageKey() {
                var org = typeof window.CURRENT_ORG_ID !== 'undefined' ? window.CURRENT_ORG_ID : '0';
                var uid = typeof window.CURRENT_USER_ID !== 'undefined' ? window.CURRENT_USER_ID : '0';
                return WIZARD_TOUR_STORAGE_PREFIX + org + '_' + uid;
            }

            function showWizardProgressBar() {
                var bar = document.getElementById('wizardProgressBar');
                if (bar) {
                    bar.hidden = false;
                    bar.classList.add('is-visible');
                }
                document.body.classList.add('wizard-active');
            }

            function hideWizardProgressBar() {
                var bar = document.getElementById('wizardProgressBar');
                if (bar) {
                    bar.hidden = true;
                    bar.classList.remove('is-visible');
                }
                document.body.classList.remove('wizard-active');
            }

            function rebuildWizardVisibleSteps(opts) {
                opts = opts || {};
                var steps = ['name'];
                var needsImportPath = postProjectCreateFlow.dataMode === 'qbo_after'
                    || postProjectCreateFlow.dataMode === 'upload_after'
                    || opts.forceImportPath;
                // Keep Retrieve/Import (and Connect if used) on the bar for the whole session.
                if (needsImportPath) {
                    if (postProjectCreateFlow.includeQboConnect) {
                        steps.push('qbo_connect');
                    }
                    steps.push('qbo_range');
                    steps.push('qbo_import');
                }
                var hasVendors = (postProjectCreateFlow.vendorCount || 0) > 0 || postProjectCreateFlow.importCompleted;
                if (hasVendors || opts.assumeVendors) {
                    steps.push('purposes');
                    if (postProjectCreateFlow.hasPriorProjects) {
                        steps.push('chats');
                    }
                    steps.push('review');
                    steps.push('tour');
                }
                if ((postProjectCreateFlow.orgMemberCount || 1) <= 1) {
                    steps.push('invite');
                }
                steps.push('done');
                // When still on name / early, keep vendor-dependent steps in the plan so the bar foreshadows the path.
                if (!hasVendors && !opts.assumeVendors && (opts.atName || postProjectCreateFlow.step === 'name'
                    || postProjectCreateFlow.step === 'qbo_connect'
                    || postProjectCreateFlow.step === 'qbo_range'
                    || postProjectCreateFlow.step === 'qbo_import'
                    || postProjectCreateFlow.step === 'qbo'
                    || postProjectCreateFlow.step === 'qbo_waiting_sync')) {
                    var foreshadow = ['purposes', 'review', 'tour'];
                    if (postProjectCreateFlow.hasPriorProjects) {
                        foreshadow.splice(1, 0, 'chats');
                    }
                    foreshadow.forEach(function(id) {
                        if (steps.indexOf(id) === -1) {
                            var doneIdx = steps.indexOf('done');
                            var inviteIdx = steps.indexOf('invite');
                            var insertAt = inviteIdx >= 0 ? inviteIdx : (doneIdx >= 0 ? doneIdx : steps.length);
                            steps.splice(insertAt, 0, id);
                        }
                    });
                }
                postProjectCreateFlow.visibleSteps = steps;
                return steps;
            }

            function wizardStepIndex(stepId) {
                var steps = postProjectCreateFlow.visibleSteps || [];
                return steps.indexOf(stepId);
            }

            function updateWizardProgressBar() {
                var bar = document.getElementById('wizardProgressBar');
                if (!bar) return;
                var steps = postProjectCreateFlow.visibleSteps || [];
                if (!steps.length) {
                    rebuildWizardVisibleSteps({ atName: postProjectCreateFlow.step === 'name' });
                    steps = postProjectCreateFlow.visibleSteps || [];
                }
                var stepId = postProjectCreateFlow.step;
                if (stepId === 'qbo' || stepId === 'qbo_waiting_sync') {
                    stepId = QBO_ORG_CONNECTED ? 'qbo_range' : 'qbo_connect';
                }
                if (stepId === 'purpose' || stepId === 'purpose_check' || stepId === 'purpose_done') {
                    stepId = 'purposes';
                }
                if (stepId === 'invite_open') {
                    stepId = 'invite';
                }
                if (stepId === 'upload' || stepId === 'upload_waiting_import') {
                    stepId = 'qbo_import';
                }
                var idx = steps.indexOf(stepId);
                if (idx < 0) {
                    idx = 0;
                    stepId = steps[0] || 'name';
                }
                var total = Math.max(1, steps.length);
                var pct = Math.round(((idx + 1) / total) * 100);
                var fill = document.getElementById('wizardProgressFill');
                if (fill) fill.style.width = pct + '%';
                var meta = document.getElementById('wizardProgressMeta');
                var def = WIZARD_STEP_DEFS.find(function(s) { return s.id === stepId; });
                var label = def ? def.label : stepId;
                var name = postProjectCreateFlow.projectName || 'your project';
                if (meta) {
                    meta.innerHTML = '<span class="wizard-progress-bar__title">Setting up '
                        + escapeHtml(name) + '</span>'
                        + '<span class="wizard-progress-bar__step-label">Step '
                        + (idx + 1) + ' of ' + total + ' · ' + escapeHtml(label) + '</span>';
                }
                bar.setAttribute('aria-valuenow', String(idx + 1));
                bar.setAttribute('aria-valuemax', String(total));
                bar.setAttribute('aria-label', 'Project setup progress: step ' + (idx + 1) + ' of ' + total + ', ' + label);
                var ticks = document.getElementById('wizardProgressSteps');
                if (ticks) {
                    ticks.innerHTML = steps.map(function(id, i) {
                        var d = WIZARD_STEP_DEFS.find(function(s) { return s.id === id; });
                        var cls = 'wizard-progress-bar__tick';
                        if (i < idx) cls += ' is-done';
                        if (i === idx) cls += ' is-current';
                        return '<div class="' + cls + '">' + escapeHtml(d ? d.label : id) + '</div>';
                    }).join('');
                }
            }

            function setWizardStep(stepId) {
                postProjectCreateFlow.step = stepId;
                rebuildWizardVisibleSteps({
                    atName: stepId === 'name',
                    assumeVendors: ['purposes', 'chats', 'review', 'tour', 'invite', 'done'].indexOf(stepId) !== -1
                        || postProjectCreateFlow.importCompleted
                });
                updateWizardProgressBar();
                showWizardProgressBar();
            }

            function openPostCreateQboSyncModal() {
                setWizardStep('qbo_range');
                closeAppModal('appModalPostCreateUpload');
                var range = defaultQboDateRange();
                var startEl = document.getElementById('qboSyncStartDate');
                var endEl = document.getElementById('qboSyncEndDate');
                if (startEl) startEl.value = range.start;
                if (endEl) endEl.value = range.end;
                var titleEl = document.getElementById('appModalQboDateRangeTitle');
                if (titleEl) titleEl.textContent = 'Retrieve QuickBooks data';
                prepareQboWeeklyImportConsent().finally(function() {
                    openAppModal('appModalQboDateRange');
                });
            }

            function reopenPostCreateUploadModal() {
                postProjectCreateFlow.importCompleted = false;
                if (QBO_ORG_CONNECTED) {
                    openPostCreateQboSyncModal();
                    return;
                }
                setWizardStep('qbo_connect');
                refreshPostCreateQboButtons();
                openAppModal('appModalPostCreateUpload');
            }

            function refreshPostCreateQboButtons() {
                var connectBtn = document.getElementById('postCreateQboConnectBtn');
                var syncBtn = document.getElementById('postCreateQboSyncBtn');
                if (connectBtn) connectBtn.style.display = QBO_ORG_CONNECTED ? 'none' : '';
                if (syncBtn) syncBtn.style.display = QBO_ORG_CONNECTED ? '' : 'none';
            }

            function handlePostCreateImportFailure() {
                if (!isPostCreateUploadWaiting()) return;
                postProjectCreateFlow.postCreateCsvImportInFlight = false;
                closeAppModal('appModalCsvAccounts');
                closeAppModal('appModalCsvMapping');
                closeAppModal('appModalQboDateRange');
                reopenPostCreateUploadModal();
            }

            function maybeReturnToPostCreateUploadAfterCsvClose(modalId) {
                if (!isPostCreateUploadWaiting()) return;
                if (postProjectCreateFlow.postCreateCsvImportInFlight) return;
                if (!isPostCreateCsvModalId(modalId)) return;
                if (modalId === 'appModalCsvAccounts' && postProjectCreateFlow.step === 'qbo_import') {
                    setWizardStep('qbo_range');
                    openAppModal('appModalQboDateRange');
                    return;
                }
                reopenPostCreateUploadModal();
            }

            function markWizardImportAccountsOpen() {
                if (postProjectCreateFlow.active) {
                    setWizardStep('qbo_import');
                }
            }

            function setPostCreateSubtitle(elId) {
                var el = document.getElementById(elId);
                if (!el) return;
                var name = postProjectCreateFlow.projectName || 'your project';
                el.textContent = 'Setting up ' + name;
            }

            function fetchActiveProjectVendorCount() {
                var fd = new FormData();
                fd.append('action', 'load_cost_calculator');
                return fetch(window.location.href, { method: 'POST', body: fd, credentials: 'same-origin' })
                    .then(function(r) { return r.json(); })
                    .then(function(data) {
                        if (!data || !data.success || !Array.isArray(data.items)) return 0;
                        return data.items.filter(function(item) {
                            return String(item.vendor_name || '').trim() !== '';
                        }).length;
                    })
                    .catch(function() { return 0; });
            }

            function wizardCurrentProjectId() {
                return parseInt(postProjectCreateFlow.projectId, 10)
                    || parseInt(typeof currentActiveProjectId !== 'undefined' ? currentActiveProjectId : 0, 10)
                    || 0;
            }

            function fetchHasPriorProjects() {
                return postJson({ action: 'project_list' }).then(function(d) {
                    var projects = Array.isArray(d.projects) ? d.projects : [];
                    // Empty org: first project ever — nothing to copy purposes from.
                    if (projects.length === 0) {
                        postProjectCreateFlow.hasPriorProjects = false;
                        return false;
                    }
                    var currentId = wizardCurrentProjectId();
                    var count = 0;
                    projects.forEach(function(p) {
                        var pid = parseInt(p.id, 10) || 0;
                        // Before create (currentId === 0), every listed project is a prior project.
                        // After create, exclude the new project itself.
                        if (pid > 0 && (currentId === 0 || pid !== currentId)) count += 1;
                    });
                    postProjectCreateFlow.hasPriorProjects = count > 0;
                    return postProjectCreateFlow.hasPriorProjects;
                }).catch(function() {
                    postProjectCreateFlow.hasPriorProjects = false;
                    return false;
                });
            }

            function populateWizardSourceSelect(selectId) {
                var select = document.getElementById(selectId);
                if (!select) return Promise.resolve(false);
                return postJson({ action: 'project_list' }).then(function(d) {
                    select.innerHTML = '';
                    var firstOpt = null;
                    var currentId = wizardCurrentProjectId();
                    var projects = Array.isArray(d.projects) ? d.projects : [];
                    projects.forEach(function(p) {
                        var pid = parseInt(p.id, 10) || 0;
                        if (pid <= 0 || pid === currentId) return;
                        var opt = document.createElement('option');
                        opt.value = String(pid);
                        opt.textContent = p.name || ('Project ' + pid);
                        select.appendChild(opt);
                        if (!firstOpt) firstOpt = opt;
                    });
                    var prev = postProjectCreateFlow.previousActiveProjectId;
                    if (prev > 0 && prev !== currentId) {
                        select.value = String(prev);
                    } else if (firstOpt) {
                        select.value = firstOpt.value;
                    }
                    postProjectCreateFlow.hasPriorProjects = select.options.length > 0;
                    return select.options.length > 0;
                });
            }

            function resetPostCreatePurposeModal() {
                postProjectCreateFlow.copyPurposes = null;
                postProjectCreateFlow.overwriteBlankPurposes = false;
                var questionsBlock = document.getElementById('postCreatePurposeQuestionsBlock');
                var sourceBlock = document.getElementById('postCreatePurposeSelectBlock');
                var continueBtn = document.getElementById('postCreatePurposeContinueBtn');
                var proceedBtn = document.getElementById('postCreatePurposeProceedBtn');
                var select = document.getElementById('postCreatePurposeSource');
                if (questionsBlock) questionsBlock.style.display = '';
                if (sourceBlock) sourceBlock.style.display = 'none';
                if (continueBtn) continueBtn.style.display = '';
                if (proceedBtn) proceedBtn.style.display = 'none';
                if (select) select.innerHTML = '';
                document.querySelectorAll('input[name="postCreateCopyPurposes"]').forEach(function(r) { r.checked = false; });
            }

            function resetPostCreateChatsModal() {
                postProjectCreateFlow.copyChats = null;
                var questionsBlock = document.getElementById('postCreateChatsQuestionsBlock');
                var sourceBlock = document.getElementById('postCreateChatsSelectBlock');
                var continueBtn = document.getElementById('postCreateChatsContinueBtn');
                var proceedBtn = document.getElementById('postCreateChatsProceedBtn');
                var select = document.getElementById('postCreateChatsSource');
                if (questionsBlock) questionsBlock.style.display = '';
                if (sourceBlock) sourceBlock.style.display = 'none';
                if (continueBtn) continueBtn.style.display = '';
                if (proceedBtn) proceedBtn.style.display = 'none';
                if (select) select.innerHTML = '';
                document.querySelectorAll('input[name="postCreateCopyChats"]').forEach(function(r) { r.checked = false; });
            }

            function openPostCreatePurposeModal() {
                return fetchHasPriorProjects().then(function(hasPrior) {
                    if (!hasPrior) {
                        runVendorRedundancyStep();
                        return false;
                    }
                    resetPostCreatePurposeModal();
                    setPostCreateSubtitle('postCreatePurposeSubtitle');
                    setWizardStep('purposes');
                    openAppModal('appModalPostCreatePurpose');
                    return true;
                });
            }

            function openPostCreateChatsModal() {
                return fetchHasPriorProjects().then(function(hasPrior) {
                    if (!hasPrior) {
                        runVendorRedundancyStep();
                        return false;
                    }
                    resetPostCreateChatsModal();
                    setPostCreateSubtitle('postCreateChatsSubtitle');
                    setWizardStep('chats');
                    openAppModal('appModalPostCreateChats');
                    return true;
                });
            }

            function openPostCreateInviteModal() {
                setPostCreateSubtitle('postCreateInviteSubtitle');
                setWizardStep('invite');
                openAppModal('appModalPostCreateInvite');
            }

            function openSetupCompleteModal() {
                setWizardStep('done');
                openAppModal('appModalSetupComplete');
            }

            function formatMoney(n) {
                var v = Number(n) || 0;
                return '$' + v.toLocaleString(undefined, { minimumFractionDigits: 0, maximumFractionDigits: 0 });
            }

            var vendorRedundancyModalFromWizard = false;
            var vendorRedundancyAnalyzeBusy = false;

            function clearVendorRedundancyHighlights() {
                document.querySelectorAll('#calculatorRows tr.vendor-row--redundancy-hit').forEach(function(row) {
                    row.classList.remove('vendor-row--redundancy-hit');
                });
            }

            function normalizeVendorNameClient(name) {
                return String(name || '').trim().toLowerCase();
            }

            function highlightVendorRedundancyRows(data, mode) {
                clearVendorRedundancyHighlights();
                var idSet = {};
                var nameSet = {};
                var showDups = mode === 'duplicates' || mode === 'all';
                var showOverlaps = mode === 'overlaps' || mode === 'all';

                if (showDups) {
                    (data.duplicates || []).forEach(function(d) {
                        if ((Number(d.extra_annual_cost) || 0) <= 0) return;
                        (d.row_ids || []).forEach(function(id) {
                            var n = parseInt(id, 10) || 0;
                            if (n > 0) idSet[String(n)] = true;
                        });
                    });
                }
                if (showOverlaps) {
                    (data.overlaps || []).forEach(function(o) {
                        if ((Number(o.suggested_annual_savings) || 0) <= 0) return;
                        var a = normalizeVendorNameClient(o.vendor_a);
                        var b = normalizeVendorNameClient(o.vendor_b);
                        if (a) nameSet[a] = true;
                        if (b) nameSet[b] = true;
                    });
                }

                var firstHit = null;
                document.querySelectorAll('#calculatorRows tr').forEach(function(row) {
                    var idEl = row.querySelector('.row-db-id');
                    var id = idEl ? (parseInt(idEl.value, 10) || 0) : 0;
                    var vendorInput = row.querySelector('input[name="vendor[]"]');
                    var vName = normalizeVendorNameClient(vendorInput ? vendorInput.value : '');
                    var hit = (id > 0 && idSet[String(id)]) || (vName && nameSet[vName]);
                    if (hit) {
                        row.classList.add('vendor-row--redundancy-hit');
                        if (!firstHit) firstHit = row;
                    }
                });
                if (firstHit && typeof firstHit.scrollIntoView === 'function') {
                    firstHit.scrollIntoView({ block: 'center', inline: 'nearest' });
                }
            }

            function openVendorRedundancyModal(data, options) {
                options = options || {};
                var mode = options.mode || 'all';
                var fromWizard = !!options.fromWizard;
                vendorRedundancyModalFromWizard = fromWizard;

                if (fromWizard) {
                    setWizardStep('review');
                }

                var titleEl = document.getElementById('appModalVendorRedundancyTitle');
                var summary = document.getElementById('wizardReviewSummary');
                var list = document.getElementById('wizardReviewList');
                var msg = document.getElementById('wizardReviewMessage');
                var continueBtn = document.getElementById('wizardReviewContinueBtn');
                var dupSave = Number(data && data.duplicate_savings) || 0;
                var ovSave = Number(data && data.overlap_savings) || 0;
                var showDups = mode === 'duplicates' || mode === 'all';
                var showOverlaps = mode === 'overlaps' || mode === 'all';

                if (titleEl) {
                    if (mode === 'duplicates') titleEl.textContent = 'Duplicate vendors';
                    else if (mode === 'overlaps') titleEl.textContent = 'Overlapping vendors';
                    else titleEl.textContent = 'Overlapping & duplicate vendors';
                }
                if (continueBtn) {
                    continueBtn.textContent = fromWizard ? 'Continue' : 'Got it';
                }
                if (msg) {
                    if (mode === 'duplicates') {
                        msg.textContent = 'Identify vendors you will not use anymore. Based on duplicates you could save '
                            + formatMoney(dupSave) + '.';
                    } else if (mode === 'overlaps') {
                        msg.textContent = 'Identify vendors you will not use anymore. Based on potential overlaps you could save '
                            + formatMoney(ovSave) + '.';
                    } else {
                        msg.textContent = 'Identify vendors you will not use anymore. Based on duplicates you could save '
                            + formatMoney(dupSave) + ', and based on potential overlaps you could save '
                            + formatMoney(ovSave) + '.';
                    }
                }
                if (summary) {
                    var pills = '';
                    if (showDups) {
                        pills += '<span class="wizard-review-pill wizard-review-pill--dup">Duplicates · save '
                            + formatMoney(dupSave) + '</span>';
                    }
                    if (showOverlaps) {
                        pills += '<span class="wizard-review-pill wizard-review-pill--overlap">Overlaps · save '
                            + formatMoney(ovSave) + '</span>';
                    }
                    summary.innerHTML = pills;
                }
                var html = '';
                if (showDups) {
                    (data.duplicates || []).forEach(function(d) {
                        var extra = Number(d.extra_annual_cost) || 0;
                        if (extra <= 0) return;
                        html += '<div class="wizard-review-row wizard-review-row--dup">'
                            + '<div class="wizard-review-row__title">Duplicate: ' + escapeHtml(d.vendor_name || '') + '</div>'
                            + '<div class="wizard-review-row__meta">' + (d.row_count || 0)
                            + ' rows · extra annual ' + formatMoney(extra) + '</div>'
                            + '</div>';
                    });
                }
                if (showOverlaps) {
                    (data.overlaps || []).forEach(function(o) {
                        var save = Number(o.suggested_annual_savings) || 0;
                        if (save <= 0) return;
                        html += '<div class="wizard-review-row wizard-review-row--overlap">'
                            + '<div class="wizard-review-row__title">' + escapeHtml(o.vendor_a || '')
                            + ' ↔ ' + escapeHtml(o.vendor_b || '') + '</div>'
                            + '<div class="wizard-review-row__meta">' + escapeHtml(o.reason || 'Potential overlap')
                            + ' · potential save ' + formatMoney(save) + '</div>'
                            + '</div>';
                    });
                }
                if (!html) {
                    if (mode === 'duplicates') html = '<p class="wizard-review-empty">No duplicates found.</p>';
                    else if (mode === 'overlaps') html = '<p class="wizard-review-empty">No overlaps found.</p>';
                    else html = '<p class="wizard-review-empty">No duplicates or overlaps found.</p>';
                }
                if (list) list.innerHTML = html;
                if (data.overlap_warning) {
                    showSnackbar(data.overlap_warning, 'info');
                }
                highlightVendorRedundancyRows(data || {}, mode);
                openAppModal('appModalVendorRedundancy');
            }

            function dismissVendorRedundancyModal() {
                closeAppModal('appModalVendorRedundancy');
                if (vendorRedundancyModalFromWizard && postProjectCreateFlow.active) {
                    vendorRedundancyModalFromWizard = false;
                    advancePostProjectCreateFlow();
                    return;
                }
                vendorRedundancyModalFromWizard = false;
                clearVendorRedundancyHighlights();
            }

            function setVendorRedundancyToolbarBusy(busy) {
                vendorRedundancyAnalyzeBusy = !!busy;
                var dupBtn = document.getElementById('analyzeDuplicatesBtn');
                var ovBtn = document.getElementById('analyzeOverlapsBtn');
                if (dupBtn) dupBtn.disabled = !!busy;
                if (ovBtn) ovBtn.disabled = !!busy;
            }

            function runToolbarVendorRedundancy(mode) {
                if (vendorRedundancyAnalyzeBusy) return;
                clearVendorRedundancyHighlights();
                setVendorRedundancyToolbarBusy(true);
                var snack = mode === 'duplicates'
                    ? 'Checking for duplicate vendors…'
                    : 'Checking for overlapping vendors…';
                showSnackbar(snack, 'info');
                return postJson({ action: 'analyze_vendor_redundancy', mode: mode }).then(function(d) {
                    if (!d || !d.success) {
                        showSnackbar((d && d.error) || 'Could not analyze vendors.', 'error');
                        openVendorRedundancyModal({
                            duplicates: [],
                            overlaps: [],
                            duplicate_savings: 0,
                            overlap_savings: 0
                        }, { mode: mode, fromWizard: false });
                        return;
                    }
                    openVendorRedundancyModal(d, { mode: mode, fromWizard: false });
                }).catch(function() {
                    showSnackbar('Could not analyze vendors.', 'error');
                    openVendorRedundancyModal({
                        duplicates: [],
                        overlaps: [],
                        duplicate_savings: 0,
                        overlap_savings: 0
                    }, { mode: mode, fromWizard: false });
                }).finally(function() {
                    setVendorRedundancyToolbarBusy(false);
                });
            }

            function runVendorRedundancyStep() {
                setWizardStep('review');
                showSnackbar('Checking for duplicate and overlapping vendors…', 'info');
                return postJson({ action: 'analyze_vendor_redundancy', mode: 'all' }).then(function(d) {
                    if (!d || !d.success) {
                        showSnackbar((d && d.error) || 'Could not analyze vendors.', 'error');
                        openVendorRedundancyModal({
                            duplicates: [],
                            overlaps: [],
                            duplicate_savings: 0,
                            overlap_savings: 0
                        }, { mode: 'all', fromWizard: true });
                        return;
                    }
                    openVendorRedundancyModal(d, { mode: 'all', fromWizard: true });
                }).catch(function() {
                    showSnackbar('Could not analyze vendors.', 'error');
                    openVendorRedundancyModal({
                        duplicates: [],
                        overlaps: [],
                        duplicate_savings: 0,
                        overlap_savings: 0
                    }, { mode: 'all', fromWizard: true });
                });
            }

            function unbindWizardCoachScrollSync() {
                if (!wizardCoachScrollBound || !wizardCoachSyncHandler) {
                    wizardCoachScrollBound = false;
                    wizardCoachSyncHandler = null;
                    return;
                }
                window.removeEventListener('scroll', wizardCoachSyncHandler, true);
                window.removeEventListener('resize', wizardCoachSyncHandler);
                document.removeEventListener('scroll', wizardCoachSyncHandler, true);
                wizardCoachScrollBound = false;
                wizardCoachSyncHandler = null;
            }

            function bindWizardCoachScrollSync() {
                if (wizardCoachScrollBound) return;
                wizardCoachSyncHandler = function() {
                    var overlay = document.getElementById('wizardCoachOverlay');
                    if (!overlay || !overlay.classList.contains('is-open')) return;
                    var steps = WIZARD_COACH_STEPS;
                    var idx = postProjectCreateFlow.tourIndex || 0;
                    var step = steps[idx];
                    if (!step) return;
                    syncWizardCoachPosition(step);
                };
                window.addEventListener('scroll', wizardCoachSyncHandler, true);
                window.addEventListener('resize', wizardCoachSyncHandler);
                document.addEventListener('scroll', wizardCoachSyncHandler, true);
                wizardCoachScrollBound = true;
            }

            function closeWizardCoach() {
                unbindWizardCoachScrollSync();
                var overlay = document.getElementById('wizardCoachOverlay');
                if (overlay) {
                    overlay.classList.remove('is-open');
                    overlay.setAttribute('aria-hidden', 'true');
                }
            }

            function ensureWizardCoachTargetVisible(step) {
                if (!step || !step.selector) return null;
                var target = document.querySelector(step.selector);
                if (target && typeof target.scrollIntoView === 'function') {
                    target.scrollIntoView({ block: 'center', inline: 'nearest' });
                }
                return target;
            }

            function syncWizardCoachPosition(step) {
                var target = step && step.selector ? document.querySelector(step.selector) : null;
                var spot = document.getElementById('wizardCoachSpot');
                var bubble = document.getElementById('wizardCoachBubble');
                var textEl = document.getElementById('wizardCoachText');
                var dim = document.getElementById('wizardCoachDim');
                if (!spot || !bubble || !textEl) return false;
                if (!target) {
                    textEl.textContent = step.text;
                    bubble.style.left = '16px';
                    bubble.style.right = '16px';
                    bubble.style.top = 'auto';
                    bubble.style.bottom = '24px';
                    spot.style.display = 'none';
                    if (dim) dim.classList.add('is-on');
                    return true;
                }
                if (dim) dim.classList.remove('is-on');
                var rect = target.getBoundingClientRect();
                var pad = 6;
                spot.style.display = 'block';
                spot.style.top = Math.max(0, rect.top - pad) + 'px';
                spot.style.left = Math.max(0, rect.left - pad) + 'px';
                spot.style.width = Math.max(24, rect.width + pad * 2) + 'px';
                spot.style.height = Math.max(24, rect.height + pad * 2) + 'px';
                textEl.textContent = step.text;
                var bubbleWidth = Math.min(360, window.innerWidth - 24);
                var left = Math.min(Math.max(12, rect.left), window.innerWidth - bubbleWidth - 12);
                var top = rect.bottom + 14;
                if (top + 160 > window.innerHeight) {
                    top = Math.max(12, rect.top - 160);
                }
                bubble.style.width = bubbleWidth + 'px';
                bubble.style.left = left + 'px';
                bubble.style.top = top + 'px';
                bubble.style.bottom = 'auto';
                bubble.style.right = 'auto';
                return true;
            }

            function positionWizardCoach(step, opts) {
                opts = opts || {};
                if (opts.scrollIntoView !== false) {
                    ensureWizardCoachTargetVisible(step);
                }
                return syncWizardCoachPosition(step);
            }

            function renderWizardCoachStep() {
                var steps = WIZARD_COACH_STEPS;
                var idx = postProjectCreateFlow.tourIndex || 0;
                if (idx >= steps.length) {
                    finishWizardTour();
                    return;
                }
                var step = steps[idx];
                if (step && step.ensurePurposeVisible && typeof setPurposeColumnState === 'function') {
                    setPurposeColumnState(true);
                }
                var overlay = document.getElementById('wizardCoachOverlay');
                if (overlay) {
                    overlay.classList.add('is-open');
                    overlay.setAttribute('aria-hidden', 'false');
                }
                bindWizardCoachScrollSync();
                positionWizardCoach(step, { scrollIntoView: true });
                var nextBtn = document.getElementById('wizardCoachNextBtn');
                if (nextBtn) {
                    nextBtn.textContent = (idx >= steps.length - 1) ? 'Got it' : 'Next';
                }
            }

            function startWizardCoachTour() {
                setWizardStep('tour');
                closeAppModal('appModalVendorRedundancy');
                closeAppModal('appModalPostCreatePurpose');
                closeAppModal('appModalPostCreateChats');
                closeAppModal('appModalPostCreateInvite');
                closeAppModal('appModalPostCreateUpload');
                postProjectCreateFlow.tourIndex = 0;
                // Allow grid to paint without modal overlay.
                setTimeout(function() {
                    renderWizardCoachStep();
                }, 80);
            }

            function finishWizardTour() {
                closeWizardCoach();
                try {
                    localStorage.setItem(wizardTourStorageKey(), '1');
                } catch (e) {}
                continueAfterTour();
            }

            function continueAfterTour() {
                if ((postProjectCreateFlow.orgMemberCount || 1) <= 1) {
                    openPostCreateInviteModal();
                } else {
                    openSetupCompleteModal();
                }
            }

            function proceedToPurposeOrInvite() {
                if (postProjectCreateFlow.purposeCheckInFlight) return;
                var projectId = parseInt(postProjectCreateFlow.projectId, 10) || parseInt(currentActiveProjectId, 10) || 0;
                if (!projectId) {
                    continueAfterTour();
                    return;
                }
                postProjectCreateFlow.purposeCheckInFlight = true;
                setWizardStep('purposes');
                var syncActive = postJson({ action: 'project_set_active', project_id: projectId }).then(function(d) {
                    if (d && d.success) {
                        currentActiveProjectId = projectId;
                    }
                }).catch(function() {});
                syncActive.then(function() {
                    return Promise.all([fetchActiveProjectVendorCount(), fetchHasPriorProjects()]);
                }).then(function(results) {
                    var count = results[0] || 0;
                    postProjectCreateFlow.vendorCount = count;
                    if (count === 0) {
                        showSnackbar('No vendors to set up yet. You can import QuickBooks data anytime.', 'info');
                        continueAfterTour();
                        return;
                    }
                    showSnackbar('Populating purposes with AI… For many vendors, this may take up to 3 minutes…', 'info');
                    showAiPopulateLoader('Populating purposes with AI… For many vendors, this may take up to 3 minutes…');
                    clearTimeout(saveTimeout);
                    var populateFn = typeof window.runProjectAutoPopulatePurpose === 'function'
                        ? window.runProjectAutoPopulatePurpose
                        : null;
                    var waitForSaves = typeof window.waitForCalculatorSaveIdle === 'function'
                        ? window.waitForCalculatorSaveIdle()
                        : Promise.resolve();
                    var populatePromise = waitForSaves.then(function() {
                        if (!populateFn) {
                            return Promise.resolve({ success: false, error: 'Auto populate is not ready yet.' });
                        }
                        return populateFn(projectId, { silent: true, skipClientSave: true, hideLoader: true });
                    });
                    return populatePromise.then(function(d) {
                        if (!d || !d.success) {
                            showSnackbar((d && d.error) || 'Purpose auto-populate failed.', 'error');
                        } else {
                            var updated = typeof d.updated === 'number' ? d.updated : 0;
                            if (updated > 0) {
                                showSnackbar('Populated purposes for ' + updated + ' vendor(s).', 'success');
                            } else if (!(d.resolved && d.resolved.length)) {
                                showSnackbar('No purposes could be resolved for these vendors.', 'info');
                            }
                        }
                        return loadCalculatorData().then(function() {
                            if (d && Array.isArray(d.resolved) && d.resolved.length
                                && typeof window.applyPurposeLookupResultsToUi === 'function') {
                                window.applyPurposeLookupResultsToUi(d.resolved);
                            }
                        });
                    }).then(function() {
                        if (postProjectCreateFlow.hasPriorProjects) {
                            openPostCreatePurposeModal();
                        } else {
                            runVendorRedundancyStep();
                        }
                    }).catch(function() {
                        showSnackbar('Could not finish purpose setup.', 'error');
                        if (postProjectCreateFlow.hasPriorProjects) {
                            openPostCreatePurposeModal();
                        } else {
                            runVendorRedundancyStep();
                        }
                    }).finally(function() {
                        hideAiPopulateLoader();
                    });
                }).catch(function() {
                    showSnackbar('Could not finish purpose setup.', 'error');
                    continueAfterTour();
                }).finally(function() {
                    postProjectCreateFlow.purposeCheckInFlight = false;
                });
            }

            function advancePostProjectCreateFlow() {
                if (!postProjectCreateFlow.active) return;
                var step = postProjectCreateFlow.step;
                if (step === 'purpose_check' || (step === 'purposes' && postProjectCreateFlow.purposeCheckInFlight)) return;
                if (step === 'upload' || step === 'upload_waiting_import' || step === 'qbo' || step === 'qbo_waiting_sync'
                    || step === 'qbo_connect' || step === 'qbo_range' || step === 'qbo_import') {
                    clearPostCreateFlowSessionStorage();
                    postProjectCreateFlow.importCompleted = postProjectCreateFlow.importCompleted
                        || step === 'qbo_import'
                        || step === 'qbo_waiting_sync';
                    proceedToPurposeOrInvite();
                    return;
                }
                if (step === 'purpose' || step === 'purpose_done' || step === 'purposes') {
                    if (postProjectCreateFlow.hasPriorProjects) {
                        openPostCreateChatsModal();
                    } else {
                        runVendorRedundancyStep();
                    }
                    return;
                }
                if (step === 'chats') {
                    runVendorRedundancyStep();
                    return;
                }
                if (step === 'review') {
                    startWizardCoachTour();
                    return;
                }
                if (step === 'tour') {
                    finishWizardTour();
                    return;
                }
                if (step === 'invite' || step === 'invite_open') {
                    openSetupCompleteModal();
                }
            }

            function endPostProjectCreateFlow() {
                if (!postProjectCreateFlow.active) return;
                postProjectCreateFlow.active = false;
                postProjectCreateFlow.step = null;
                postProjectCreateFlow.importCompleted = false;
                postProjectCreateFlow.purposeCheckInFlight = false;
                postProjectCreateFlow.postCreateCsvImportInFlight = false;
                postProjectCreateFlow.visibleSteps = [];
                clearPostCreateFlowSessionStorage();
                closeWizardCoach();
                hideWizardProgressBar();
                closeAppModal('appModalPostCreateUpload');
                closeAppModal('appModalPostCreatePurpose');
                closeAppModal('appModalPostCreateChats');
                closeAppModal('appModalPostCreateInvite');
                closeAppModal('appModalVendorRedundancy');
                closeAppModal('appModalSetupComplete');
                resetPostCreatePurposeModal();
                resetPostCreateChatsModal();
                var form = document.getElementById('projectWizardForm');
                if (form) form.reset();
                var uploadRadio = document.getElementById('projectWizardDataModeUpload');
                if (uploadRadio) uploadRadio.checked = true;
                if (typeof syncProjectWizardDates === 'function') {
                    syncProjectWizardDates();
                }
            }

            function beginWizardAtNameStep() {
                postProjectCreateFlow.active = true;
                postProjectCreateFlow.projectId = 0;
                postProjectCreateFlow.projectName = '';
                postProjectCreateFlow.importCompleted = false;
                postProjectCreateFlow.hasPriorProjects = false;
                postProjectCreateFlow.vendorCount = 0;
                postProjectCreateFlow.includeQboConnect = !QBO_ORG_CONNECTED;
                postProjectCreateFlow.orgMemberCount = typeof TEAM_MEMBERS_COUNT === 'number' ? TEAM_MEMBERS_COUNT : 1;
                fetchHasPriorProjects().finally(function() {
                    setWizardStep('name');
                });
            }

            /** Keep bar visible while transitioning from Name → post-create steps (Create success). */
            function prepareWizardContinueAfterCreate(opts) {
                opts = opts || {};
                postProjectCreateFlow.active = true;
                postProjectCreateFlow.projectId = parseInt(opts.projectId, 10) || 0;
                postProjectCreateFlow.projectName = opts.projectName || '';
                postProjectCreateFlow.dataMode = opts.dataMode || 'qbo_after';
                postProjectCreateFlow.previousActiveProjectId = parseInt(opts.previousActiveProjectId, 10) || 0;
                postProjectCreateFlow.includeQboConnect = !QBO_ORG_CONNECTED;
                var nextStep = 'qbo_connect';
                if (postProjectCreateFlow.dataMode === 'qbo_after' || postProjectCreateFlow.dataMode === 'upload_after') {
                    nextStep = QBO_ORG_CONNECTED ? 'qbo_range' : 'qbo_connect';
                } else {
                    nextStep = 'purposes';
                }
                setWizardStep(nextStep);
            }

            function startPostProjectCreateFlow(opts) {
                opts = opts || {};
                postProjectCreateFlow.active = true;
                postProjectCreateFlow.projectId = parseInt(opts.projectId, 10) || postProjectCreateFlow.projectId || 0;
                postProjectCreateFlow.projectName = opts.projectName || postProjectCreateFlow.projectName || '';
                postProjectCreateFlow.dataMode = opts.dataMode || postProjectCreateFlow.dataMode || 'qbo_after';
                postProjectCreateFlow.previousActiveProjectId = parseInt(opts.previousActiveProjectId, 10)
                    || postProjectCreateFlow.previousActiveProjectId
                    || 0;
                postProjectCreateFlow.importCompleted = false;
                postProjectCreateFlow.purposeCheckInFlight = false;
                postProjectCreateFlow.postCreateCsvImportInFlight = false;
                if (typeof opts.includeQboConnect === 'boolean') {
                    postProjectCreateFlow.includeQboConnect = opts.includeQboConnect;
                } else if (!postProjectCreateFlow.includeQboConnect && !QBO_ORG_CONNECTED) {
                    postProjectCreateFlow.includeQboConnect = true;
                }
                postProjectCreateFlow.orgMemberCount = typeof TEAM_MEMBERS_COUNT === 'number' ? TEAM_MEMBERS_COUNT : 1;
                showWizardProgressBar();
                fetchHasPriorProjects().then(function() {
                    if (postProjectCreateFlow.dataMode === 'qbo_after' || postProjectCreateFlow.dataMode === 'upload_after') {
                        if (QBO_ORG_CONNECTED) {
                            openPostCreateQboSyncModal();
                        } else {
                            setWizardStep('qbo_connect');
                            setPostCreateSubtitle('postCreateUploadSubtitle');
                            refreshPostCreateQboButtons();
                            openAppModal('appModalPostCreateUpload');
                        }
                    } else {
                        proceedToPurposeOrInvite();
                    }
                });
            }

            function resumePostCreateQboSyncFromOAuth() {
                var stored = loadPostCreateFlowFromSessionStorage();
                <?php
                $qboResumeFromSession = null;
                if (!empty($_SESSION['qbo_resume_wizard']) && is_array($_SESSION['qbo_resume_wizard'])) {
                    $qboResumeFromSession = $_SESSION['qbo_resume_wizard'];
                    unset($_SESSION['qbo_resume_wizard']);
                }
                ?>
                var phpResume = <?php echo json_encode($qboResumeFromSession, JSON_HEX_TAG | JSON_HEX_APOS | JSON_HEX_QUOT | JSON_HEX_AMP); ?>;
                var params = new URLSearchParams(window.location.search);
                var shouldResume = params.get('resume_qbo_sync') === '1' || (phpResume && phpResume.project_id);
                if (!shouldResume) return;

                QBO_ORG_CONNECTED = true;
                var projectId = (phpResume && phpResume.project_id) || (stored && stored.projectId) || 0;
                var projectName = (phpResume && phpResume.project_name) || (stored && stored.projectName) || '';
                var prevId = (stored && stored.previousActiveProjectId) || 0;
                if (!projectId) return;

                postProjectCreateFlow.active = true;
                postProjectCreateFlow.projectId = parseInt(projectId, 10) || 0;
                postProjectCreateFlow.projectName = projectName || '';
                postProjectCreateFlow.previousActiveProjectId = parseInt(prevId, 10) || 0;
                postProjectCreateFlow.dataMode = 'qbo_after';
                postProjectCreateFlow.importCompleted = false;
                postProjectCreateFlow.includeQboConnect = true;
                showWizardProgressBar();

                var syncActive = postJson({ action: 'project_set_active', project_id: postProjectCreateFlow.projectId })
                    .then(function(d) {
                        if (d && d.success) {
                            currentActiveProjectId = postProjectCreateFlow.projectId;
                        }
                    })
                    .catch(function() {});

                syncActive.then(function() {
                    return Promise.all([loadProjectsIntoMenu(), fetchHasPriorProjects()]);
                }).then(function() {
                    openPostCreateQboSyncModal();
                    if (window.history && window.history.replaceState) {
                        var url = new URL(window.location.href);
                        url.searchParams.delete('qbo');
                        url.searchParams.delete('resume_qbo_sync');
                        window.history.replaceState({}, document.title, url.pathname + url.search + url.hash);
                    }
                });
            }

            function openQboConnectConsent(opts) {
                opts = opts || {};
                var box = document.getElementById('qboConnectConsentCheckbox');
                var submit = document.getElementById('qboConnectConsentSubmit');
                var resume = document.getElementById('qboConnectResumeWizard');
                var projectId = document.getElementById('qboConnectProjectId');
                var projectName = document.getElementById('qboConnectProjectName');
                if (!box || !submit) return;
                if (resume) resume.value = opts.resumeWizard ? '1' : '';
                if (projectId) projectId.value = opts.projectId ? String(opts.projectId) : '';
                if (projectName) projectName.value = opts.projectName || '';
                box.checked = false;
                submit.disabled = true;
                submit.textContent = opts.reconnect ? 'Reconnect QuickBooks' : 'Connect to QuickBooks';
                openAppModal('appModalQboConnectConsent');
                var body = document.querySelector('#appModalQboConnectConsent .app-modal-body');
                if (body) body.scrollTop = 0;
            }

            function initQboConnectConsent() {
                var box = document.getElementById('qboConnectConsentCheckbox');
                var submit = document.getElementById('qboConnectConsentSubmit');
                var form = document.getElementById('qboConnectConsentForm');
                var settingsBtn = document.getElementById('qboSettingsConnectBtn');
                if (box && submit) {
                    box.addEventListener('change', function() {
                        submit.disabled = !box.checked;
                    });
                }
                if (form) {
                    form.addEventListener('submit', function(e) {
                        if (!box || !box.checked) {
                            e.preventDefault();
                            return;
                        }
                        var resume = document.getElementById('qboConnectResumeWizard');
                        if (resume && resume.value === '1' && postProjectCreateFlow.active) {
                            savePostCreateFlowToSessionStorage();
                        }
                    });
                }
                if (settingsBtn) {
                    settingsBtn.addEventListener('click', function() {
                        openQboConnectConsent({
                            reconnect: settingsBtn.getAttribute('data-reconnect') === '1'
                        });
                    });
                }
                document.querySelectorAll('#qboConnectConsentForm a[href="#qboSaverFeatures"], #qboConnectConsentForm a[data-open-qbo-features]').forEach(function(link) {
                    link.addEventListener('click', function(e) {
                        e.preventDefault();
                        e.stopPropagation();
                        openAppModal('appModalQboSaverFeatures');
                    });
                });
            }

            function initPostProjectCreateFlow() {
                var skipBtn = document.getElementById('postCreateUploadSkipBtn');
                var connectBtn = document.getElementById('postCreateQboConnectBtn');
                var syncBtn = document.getElementById('postCreateQboSyncBtn');
                if (connectBtn) {
                    connectBtn.addEventListener('click', function() {
                        if (!postProjectCreateFlow.active) return;
                        openQboConnectConsent({
                            resumeWizard: true,
                            projectId: postProjectCreateFlow.projectId || 0,
                            projectName: postProjectCreateFlow.projectName || ''
                        });
                    });
                }
                if (syncBtn) {
                    syncBtn.addEventListener('click', function() {
                        if (!postProjectCreateFlow.active) return;
                        var projectId = postProjectCreateFlow.projectId || 0;
                        var ensureActive = projectId
                            ? postJson({ action: 'project_set_active', project_id: projectId }).then(function(d) {
                                if (d && d.success) currentActiveProjectId = projectId;
                            }).catch(function() {})
                            : Promise.resolve();
                        ensureActive.then(function() {
                            openPostCreateQboSyncModal();
                        });
                    });
                }
                if (skipBtn) {
                    skipBtn.addEventListener('click', function() {
                        closeAppModal('appModalPostCreateUpload');
                        advancePostProjectCreateFlow();
                    });
                }

                var purposeContinue = document.getElementById('postCreatePurposeContinueBtn');
                var purposeProceed = document.getElementById('postCreatePurposeProceedBtn');
                if (purposeContinue) {
                    purposeContinue.addEventListener('click', function() {
                        var purposeRadio = document.querySelector('input[name="postCreateCopyPurposes"]:checked');
                        if (!purposeRadio) {
                            showSnackbar('Choose Yes or No to continue.', 'error');
                            return;
                        }
                        postProjectCreateFlow.copyPurposes = purposeRadio.value === 'yes';
                        if (!postProjectCreateFlow.copyPurposes) {
                            closeAppModal('appModalPostCreatePurpose');
                            advancePostProjectCreateFlow();
                            return;
                        }
                        populateWizardSourceSelect('postCreatePurposeSource').then(function(ok) {
                            if (!ok) {
                                showSnackbar('No other projects are available to copy from.', 'info');
                                closeAppModal('appModalPostCreatePurpose');
                                advancePostProjectCreateFlow();
                                return;
                            }
                            var questionsBlock = document.getElementById('postCreatePurposeQuestionsBlock');
                            var sourceBlock = document.getElementById('postCreatePurposeSelectBlock');
                            if (questionsBlock) questionsBlock.style.display = 'none';
                            if (sourceBlock) sourceBlock.style.display = 'grid';
                            purposeContinue.style.display = 'none';
                            if (purposeProceed) purposeProceed.style.display = '';
                        });
                    });
                }
                if (purposeProceed) {
                    purposeProceed.addEventListener('click', function() {
                        var select = document.getElementById('postCreatePurposeSource');
                        var fromId = select ? parseInt(select.value, 10) : 0;
                        if (!fromId) {
                            showSnackbar('Select a source project.', 'error');
                            return;
                        }
                        var toId = postProjectCreateFlow.projectId;
                        purposeProceed.disabled = true;
                        postJson({
                            action: 'copy_project_purposes',
                            from_project_id: fromId,
                            to_project_id: toId,
                            include_blank_purposes: 0
                        }).then(function(d) {
                            if (!d || !d.success) {
                                throw new Error((d && d.error) || 'Could not overwrite purposes.');
                            }
                            var matched = parseInt(d.matched || 0, 10) || 0;
                            showSnackbar('Overwrote purposes for ' + matched + ' matching vendor(s).', 'success');
                            return loadCalculatorData();
                        }).then(function() {
                            closeAppModal('appModalPostCreatePurpose');
                            advancePostProjectCreateFlow();
                        }).catch(function(err) {
                            showSnackbar(err && err.message ? err.message : 'Copy failed.', 'error');
                        }).finally(function() {
                            purposeProceed.disabled = false;
                        });
                    });
                }

                var chatsContinue = document.getElementById('postCreateChatsContinueBtn');
                var chatsProceed = document.getElementById('postCreateChatsProceedBtn');
                if (chatsContinue) {
                    chatsContinue.addEventListener('click', function() {
                        var chatRadio = document.querySelector('input[name="postCreateCopyChats"]:checked');
                        if (!chatRadio) {
                            showSnackbar('Choose Yes or No to continue.', 'error');
                            return;
                        }
                        postProjectCreateFlow.copyChats = chatRadio.value === 'yes';
                        if (!postProjectCreateFlow.copyChats) {
                            closeAppModal('appModalPostCreateChats');
                            advancePostProjectCreateFlow();
                            return;
                        }
                        populateWizardSourceSelect('postCreateChatsSource').then(function(ok) {
                            if (!ok) {
                                showSnackbar('No other projects are available to copy from.', 'info');
                                closeAppModal('appModalPostCreateChats');
                                advancePostProjectCreateFlow();
                                return;
                            }
                            var questionsBlock = document.getElementById('postCreateChatsQuestionsBlock');
                            var sourceBlock = document.getElementById('postCreateChatsSelectBlock');
                            if (questionsBlock) questionsBlock.style.display = 'none';
                            if (sourceBlock) sourceBlock.style.display = 'grid';
                            chatsContinue.style.display = 'none';
                            if (chatsProceed) chatsProceed.style.display = '';
                        });
                    });
                }
                if (chatsProceed) {
                    chatsProceed.addEventListener('click', function() {
                        var select = document.getElementById('postCreateChatsSource');
                        var fromId = select ? parseInt(select.value, 10) : 0;
                        if (!fromId) {
                            showSnackbar('Select a source project.', 'error');
                            return;
                        }
                        chatsProceed.disabled = true;
                        postJson({
                            action: 'copy_project_chats',
                            from_project_id: fromId,
                            to_project_id: postProjectCreateFlow.projectId
                        }).then(function(d) {
                            if (!d || !d.success) {
                                throw new Error((d && d.error) || 'Could not copy chats.');
                            }
                            var msgs = parseInt(d.copied_messages || 0, 10) || 0;
                            var vendors = parseInt(d.matched_vendors || 0, 10) || 0;
                            showSnackbar('Copied ' + msgs + ' chat message(s) across ' + vendors + ' vendor(s).', 'success');
                            return loadCalculatorData();
                        }).then(function() {
                            closeAppModal('appModalPostCreateChats');
                            advancePostProjectCreateFlow();
                        }).catch(function(err) {
                            showSnackbar(err && err.message ? err.message : 'Copy failed.', 'error');
                        }).finally(function() {
                            chatsProceed.disabled = false;
                        });
                    });
                }

                var reviewContinue = document.getElementById('wizardReviewContinueBtn');
                if (reviewContinue) {
                    reviewContinue.addEventListener('click', function() {
                        dismissVendorRedundancyModal();
                    });
                }

                var analyzeDupBtn = document.getElementById('analyzeDuplicatesBtn');
                var analyzeOvBtn = document.getElementById('analyzeOverlapsBtn');
                if (analyzeDupBtn) {
                    analyzeDupBtn.addEventListener('click', function() {
                        runToolbarVendorRedundancy('duplicates');
                    });
                }
                if (analyzeOvBtn) {
                    analyzeOvBtn.addEventListener('click', function() {
                        runToolbarVendorRedundancy('overlaps');
                    });
                }

                var coachNext = document.getElementById('wizardCoachNextBtn');
                var coachSkip = document.getElementById('wizardCoachSkipBtn');
                if (coachNext) {
                    coachNext.addEventListener('click', function() {
                        postProjectCreateFlow.tourIndex = (postProjectCreateFlow.tourIndex || 0) + 1;
                        renderWizardCoachStep();
                    });
                }
                if (coachSkip) {
                    coachSkip.addEventListener('click', function() {
                        finishWizardTour();
                    });
                }
                var inviteNo = document.getElementById('postCreateInviteNoBtn');
                var inviteYes = document.getElementById('postCreateInviteYesBtn');
                if (inviteNo) {
                    inviteNo.addEventListener('click', function() {
                        closeAppModal('appModalPostCreateInvite');
                        openSetupCompleteModal();
                    });
                }
                if (inviteYes) {
                    inviteYes.addEventListener('click', function() {
                        closeAppModal('appModalPostCreateInvite');
                        postProjectCreateFlow.step = 'invite_open';
                        updateWizardProgressBar();
                        openAppModal('appModalMembersInvite');
                    });
                }
                var setupDoneBtn = document.getElementById('setupCompleteDoneBtn');
                if (setupDoneBtn) {
                    setupDoneBtn.addEventListener('click', function() {
                        closeAppModal('appModalSetupComplete');
                        endPostProjectCreateFlow();
                        showSnackbar('Project setup complete.', 'success');
                    });
                }

                document.querySelectorAll('[data-open-modal="appModalProjectWizard"]').forEach(function(el) {
                    el.addEventListener('click', function() {
                        beginWizardAtNameStep();
                    });
                });
            }
