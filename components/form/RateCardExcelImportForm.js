import { UploadOutlined } from "@ant-design/icons";
import { Alert, Button, Collapse, List, Progress, Select, Space, Tag, Typography, Upload, message } from "antd";
import { useCallback, useEffect, useRef, useState } from "react";
import rateCardClient from "../../helpers/rate-card-client";
import { fileService } from "../../services/file.service";
import { vendorService } from "../../services/vendor.service";
import { RATE_CARD_COLLECTION_TYPE } from "../../services/constants";
import RateCardDraftEditor, {
  formatDraftIdentity,
  formatDraftTitle,
  normalizeDraft,
  serializeDraft,
  validateDraft,
} from "./RateCardDraftEditor";
import RateCardManualCsvForm from "./RateCardManualCsvForm";

const { Text, Title } = Typography;

const XLSX_MIME_TYPE = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
const ALLOWED_XLSX_MIME_TYPES = [XLSX_MIME_TYPE, "application/octet-stream", ""];
const MAX_FILE_SIZE = 10 * 1024 * 1024;
const POLL_INTERVAL_MS = 2000;
const POLLABLE_STATUSES = ["queued", "parsing", "creating"];
const CANCELLABLE_STATUSES = ["queued", "parsing", "reviewing"];
const IMPORT_STATUSES = [...POLLABLE_STATUSES, "reviewing", "completed", "failed", "cancelled"];
const STATUS_LABELS = {
  queued: "Queued",
  parsing: "Analyzing workbook",
  reviewing: "Ready for review",
  creating: "Submitting rate card",
  completed: "Completed",
  failed: "Failed",
  cancelled: "Cancelled",
};
const WORKSHEET_STATUS_LABELS = {
  queued: "Queued",
  parsing: "Analyzing",
  analyzing: "Analyzing",
  completed: "Completed",
  failed: "Error",
  error: "Error",
};
const STATUS_PROGRESS = {
  queued: 5,
  parsing: 55,
  reviewing: 100,
  creating: 85,
  completed: 100,
};

export default function RateCardExcelImportForm({
  groupId,
  initialJobId,
  open,
  onStarted,
  onCompleted,
  onCancelled,
  startJob,
  createDirect,
  validateStart,
  submitLabel = "Upload Workbook",
  description = "Completed worksheets appear below as soon as they are ready. Review all cards before final submission.",
  completionMessage = "Rate card import completed.",
  resetOnCompleted = false,
}) {
  const [fileList, setFileList] = useState([]);
  const [job, setJob] = useState(null);
  const [drafts, setDrafts] = useState([]);
  const [isStarting, setIsStarting] = useState(false);
  const [isRetrying, setIsRetrying] = useState(false);
  const [isCancelling, setIsCancelling] = useState(false);
  const [restartingWorksheetIds, setRestartingWorksheetIds] = useState({});
  const [isLoadingDrafts, setIsLoadingDrafts] = useState(false);
  const [savingDraftIds, setSavingDraftIds] = useState({});
  const [deletingDraftIds, setDeletingDraftIds] = useState({});
  const [isSavingManual, setIsSavingManual] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [requestError, setRequestError] = useState("");
  const [incomingCollectionType, setIncomingCollectionType] = useState();
  const [pollVersion, setPollVersion] = useState(0);
  const mountedRef = useRef(true);
  const draftsRef = useRef([]);
  const draftLoadSequenceRef = useRef(0);
  const completedWorksheetSignatureRef = useRef("");
  const previousJobStatusRef = useRef(null);
  const completedJobRef = useRef(null);
  const cancelledJobRef = useRef(null);
  const onStartedRef = useRef(onStarted);
  const onCompletedRef = useRef(onCompleted);
  const onCancelledRef = useRef(onCancelled);
  const vendorServiceMap = vendorService.getVendorServiceMap();
  const needsIncomingType = Boolean(groupId && !startJob && !initialJobId);

  onStartedRef.current = onStarted;
  onCompletedRef.current = onCompleted;
  onCancelledRef.current = onCancelled;
  draftsRef.current = drafts;

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  useEffect(() => {
    setFileList([]);
    setDrafts([]);
    setRequestError("");
    setIncomingCollectionType();
    draftLoadSequenceRef.current += 1;
    completedWorksheetSignatureRef.current = "";
    previousJobStatusRef.current = null;
    completedJobRef.current = null;
    cancelledJobRef.current = null;

    setJob(initialJobId ? {
      job_id: initialJobId,
      status: "queued",
      message: "Resuming import status...",
      worksheets: [],
    } : null);
  }, [groupId, initialJobId]);

  const loadDrafts = useCallback(async (jobId) => {
    const requestSequence = draftLoadSequenceRef.current + 1;
    draftLoadSequenceRef.current = requestSequence;
    setIsLoadingDrafts(true);
    try {
      const resp = await rateCardClient.listRateCardImportDrafts({ jobId }, "admin");
      if (!Array.isArray(resp?.data)) throw new Error("Draft rate cards were not returned");
      if (!mountedRef.current || requestSequence !== draftLoadSequenceRef.current) return;

      const incomingDrafts = resp.data.map(normalizeDraft);
      setDrafts((currentDrafts) => {
        const currentMap = Object.fromEntries(currentDrafts.map((draft) => [String(draft.draft_id), draft]));
        const incomingIds = new Set(incomingDrafts.map((draft) => String(draft.draft_id)));
        const mergedDrafts = incomingDrafts
          .map((draft) => (
            currentMap[String(draft.draft_id)]?._dirty
            || currentMap[String(draft.draft_id)]?._local
          )
            ? currentMap[String(draft.draft_id)]
            : draft);
        currentDrafts.forEach((draft) => {
          if ((draft._dirty || draft._local) && !incomingIds.has(String(draft.draft_id))) {
            mergedDrafts.push(draft);
          }
        });
        return mergedDrafts.sort(compareDrafts);
      });
    } finally {
      if (mountedRef.current && requestSequence === draftLoadSequenceRef.current) {
        setIsLoadingDrafts(false);
      }
    }
  }, []);

  useEffect(() => {
    if (!open || !job?.job_id || !POLLABLE_STATUSES.includes(job.status)) return;

    let cancelled = false;
    let timerId = null;

    const poll = async () => {
      try {
        const resp = await rateCardClient.getRateCardImportStatus({ jobId: job.job_id }, "admin");
        const nextJob = resp?.data;
        if (!isImportJob(nextJob) || String(nextJob.job_id) !== String(job.job_id)) {
          throw new Error("Import status was not returned");
        }
        if (cancelled) return;

        const completedSignature = getCompletedWorksheetSignature(nextJob.worksheets);
        const firstResponse = previousJobStatusRef.current == null;
        const enteredReviewing = nextJob.status === "reviewing"
          && previousJobStatusRef.current !== "reviewing";
        const completedWorksheetsChanged = completedSignature !== completedWorksheetSignatureRef.current;
        const expectedAiDraftCount = getExpectedAiDraftCount(nextJob.worksheets);
        const displayedAiDraftCount = draftsRef.current.filter((draft) => draft.source === "ai").length;

        setRequestError("");
        setJob(nextJob);
        previousJobStatusRef.current = nextJob.status;
        completedWorksheetSignatureRef.current = completedSignature;

        if (
          (firstResponse && ["reviewing", "failed"].includes(nextJob.status))
          || enteredReviewing
          || completedWorksheetsChanged
          || expectedAiDraftCount !== displayedAiDraftCount
        ) {
          await loadDrafts(nextJob.job_id);
        }
        if (nextJob.status === "cancelled" && cancelledJobRef.current !== nextJob.job_id) {
          cancelledJobRef.current = nextJob.job_id;
          onCancelledRef.current?.(nextJob);
        }
        if (nextJob.status === "completed") {
          if (completedJobRef.current !== nextJob.job_id) {
            completedJobRef.current = nextJob.job_id;
            message.success(completionMessage);
            onCompletedRef.current?.(nextJob);
          }
          if (resetOnCompleted) {
            setDrafts([]);
            setJob(null);
          }
        }

        if (POLLABLE_STATUSES.includes(nextJob.status) && !cancelled) {
          timerId = setTimeout(poll, POLL_INTERVAL_MS);
        }
        return;
      } catch (error) {
        if (cancelled) return;
        setRequestError(getErrorMessage(error, "Unable to check import status"));
      }

      if (!cancelled) timerId = setTimeout(poll, POLL_INTERVAL_MS);
    };

    poll();
    return () => {
      cancelled = true;
      if (timerId) clearTimeout(timerId);
    };
  }, [
    open,
    job?.job_id,
    job?.status,
    pollVersion,
    loadDrafts,
    completionMessage,
    resetOnCompleted,
  ]);

  const selectFile = (file) => {
    const validationError = validateXlsx(file);
    if (validationError) {
      message.error(validationError);
      return Upload.LIST_IGNORE;
    }
    setRequestError("");
    setFileList([file]);
    return false;
  };

  const startImport = async () => {
    const file = fileList[0]?.originFileObj || fileList[0];
    const validationError = validateXlsx(file);
    if (validationError) {
      message.error(validationError);
      return;
    }

    try {
      setIsStarting(true);
      setRequestError("");
      await validateStart?.();
      if (needsIncomingType && !incomingCollectionType) {
        message.error("Select a rate card type");
        return;
      }

      const uploadResp = await fileService.upload(file, "admin");
      const uploadedFile = uploadResp?.data?.[0];
      if (!uploadedFile?.id) throw new Error("Workbook upload did not return a file");

      const startResp = startJob
        ? await startJob(uploadedFile.id)
        : await rateCardClient.startRateCardImport({
          groupId,
          uploadFileId: uploadedFile.id,
          collectionType: incomingCollectionType,
        }, "admin");
      const nextJob = startResp?.data;
      if (!isImportJob(nextJob)) throw new Error("Import job was not started");
      if (!mountedRef.current) return;

      const stagedManualDrafts = draftsRef.current.filter((draft) => draft._local);
      completedJobRef.current = null;
      previousJobStatusRef.current = nextJob.status;
      completedWorksheetSignatureRef.current = getCompletedWorksheetSignature(nextJob.worksheets);
      setFileList([]);
      setDrafts(stagedManualDrafts);
      setJob(nextJob);
      onStartedRef.current?.(nextJob);
      setPollVersion((value) => value + 1);
      setIsStarting(false);

      if (stagedManualDrafts.length > 0) {
        Promise.all(stagedManualDrafts.map((draft) => persistDraft(draft, nextJob.job_id)))
          .catch(() => {
            if (mountedRef.current) {
              setRequestError(
                "Workbook review started, but one or more staged CSV cards were not saved. Save those cards again.",
              );
            }
          });
      }
      if (nextJob.status === "reviewing" || completedWorksheetSignatureRef.current) {
        await loadDrafts(nextJob.job_id);
      }
    } catch (error) {
      if (mountedRef.current) {
        setRequestError(error?.errorFields ? "" : getErrorMessage(error, "Unable to start rate card import"));
      }
    } finally {
      if (mountedRef.current) setIsStarting(false);
    }
  };

  const retryImport = async () => {
    if (!job?.job_id) return;
    try {
      setIsRetrying(true);
      setRequestError("");
      const resp = await rateCardClient.retryRateCardImport({ jobId: job.job_id }, "admin");
      const nextJob = resp?.data;
      if (!isImportJob(nextJob)) throw new Error("Import job was not retried");
      if (!mountedRef.current) return;

      setDrafts([]);
      setJob(nextJob);
      previousJobStatusRef.current = nextJob.status;
      completedWorksheetSignatureRef.current = "";
      setPollVersion((value) => value + 1);
      if (nextJob.status === "reviewing" || getCompletedWorksheetSignature(nextJob.worksheets)) {
        completedWorksheetSignatureRef.current = getCompletedWorksheetSignature(nextJob.worksheets);
        await loadDrafts(nextJob.job_id);
      }
    } catch (error) {
      if (mountedRef.current) setRequestError(getErrorMessage(error, "Unable to retry rate card import"));
    } finally {
      if (mountedRef.current) setIsRetrying(false);
    }
  };

  const restartWorksheet = async (worksheet) => {
    if (!job?.job_id) return;
    const worksheetKey = String(worksheet.worksheet_id);
    try {
      setRestartingWorksheetIds((current) => ({ ...current, [worksheetKey]: true }));
      setRequestError("");
      const resp = await rateCardClient.restartRateCardImportWorksheet({
        jobId: job.job_id,
        worksheetId: worksheet.worksheet_id,
      }, "admin");
      const nextJob = resp?.data;
      if (!isImportJob(nextJob)) throw new Error("Worksheet restart was not confirmed");
      if (!mountedRef.current) return;

      message.success(`Restarting ${worksheet.sheet_name}`);
      setJob((current) => (current ? { ...current, ...nextJob } : current));
      previousJobStatusRef.current = nextJob.status;
      setPollVersion((value) => value + 1);
    } catch (error) {
      if (mountedRef.current) setRequestError(getErrorMessage(error, "Unable to restart worksheet"));
    } finally {
      if (mountedRef.current) {
        setRestartingWorksheetIds((current) => ({ ...current, [worksheetKey]: false }));
      }
    }
  };

  const cancelImport = async () => {
    if (!job?.job_id) return;
    try {
      setIsCancelling(true);
      setRequestError("");
      const resp = await rateCardClient.cancelRateCardImport({ jobId: job.job_id }, "admin");
      if (resp?.data?.status !== "cancelled") throw new Error("Backend cancellation was not confirmed");
      if (!mountedRef.current) return;
      message.success("Import cancelled");
      cancelledJobRef.current = resp.data.job_id;
      completedJobRef.current = null;
      setFileList([]);
      setDrafts([]);
      setJob(null);
      onCancelledRef.current?.(resp.data);
    } catch (error) {
      if (mountedRef.current) setRequestError(getErrorMessage(error, "Unable to cancel the backend job"));
    } finally {
      if (mountedRef.current) setIsCancelling(false);
    }
  };

  const changeDraft = (draftId, editor) => {
    setDrafts((currentDrafts) => currentDrafts.map((draft) => (
      String(draft.draft_id) === String(draftId)
        ? { ...draft, _editor: editor, _dirty: true, _error: "" }
        : draft
    )));
  };

  const persistDraft = async (draft, targetJobId = job?.job_id) => {
    const validationError = validateDraft(draft);
    if (validationError) {
      setDraftError(draft.draft_id, validationError);
      throw new Error(`${formatDraftTitle(draft, vendorServiceMap)}: ${validationError}`);
    }

    const draftKey = String(draft.draft_id);
    if (!targetJobId) {
      const savedLocally = { ...draft, _dirty: false, _error: "" };
      setDrafts((currentDrafts) => currentDrafts.map((item) => (
        String(item.draft_id) === draftKey ? savedLocally : item
      )));
      return savedLocally;
    }

    setSavingDraftIds((current) => ({ ...current, [draftKey]: true }));
    try {
      const resp = await rateCardClient.saveRateCardImportDraft({
        jobId: targetJobId,
        draftId: draft._local ? undefined : draft.draft_id,
        table: serializeDraft(draft),
      }, "admin");
      if (!resp?.data?.draft_id) throw new Error("Saved draft rate card was not returned");
      const savedDraft = normalizeDraft(resp.data);
      setDrafts((currentDrafts) => currentDrafts
        .map((item) => String(item.draft_id) === draftKey ? savedDraft : item)
        .sort(compareDrafts));
      return savedDraft;
    } catch (error) {
      const errorMessage = getErrorMessage(error, "Unable to save draft rate card");
      setDraftError(draft.draft_id, errorMessage);
      throw new Error(errorMessage);
    } finally {
      setSavingDraftIds((current) => ({ ...current, [draftKey]: false }));
    }
  };

  const deleteDraft = async (draftId) => {
    const draftKey = String(draftId);
    const draft = draftsRef.current.find((item) => String(item.draft_id) === draftKey);
    if (draft?._local) {
      setDrafts((currentDrafts) => currentDrafts.filter((item) => String(item.draft_id) !== draftKey));
      message.success("Staged CSV rate card removed");
      return;
    }

    setDeletingDraftIds((current) => ({ ...current, [draftKey]: true }));
    try {
      const resp = await rateCardClient.deleteRateCardImportDraft({ jobId: job.job_id, draftId }, "admin");
      if (resp == null) throw new Error("Draft deletion was not confirmed");
      setDrafts((currentDrafts) => currentDrafts.filter((draft) => String(draft.draft_id) !== draftKey));
      message.success("Draft rate card removed");
    } catch (error) {
      setRequestError(getErrorMessage(error, "Unable to remove draft rate card"));
    } finally {
      setDeletingDraftIds((current) => ({ ...current, [draftKey]: false }));
    }
  };

  const createManualDraft = async (table, collectionType) => {
    setIsSavingManual(true);
    setRequestError("");
    try {
      const resolvedCollectionType = collectionType || incomingCollectionType;
      if (groupId && !isMutableImportJob(job)) {
        if (needsIncomingType && !resolvedCollectionType) {
          throw new Error("Select a rate card type");
        }
        const resp = await rateCardClient.addRateCardCollection({
          groupId,
          table,
          collectionType: resolvedCollectionType,
        }, "admin");
        if (!resp?.data?.collection_id) throw new Error("CSV rate card was not added");
        message.success("CSV rate card added");
        onStartedRef.current?.(resp.data);
        return;
      }

      if (!job?.job_id) {
        const localDraft = normalizeDraft({
          draft_id: `local-${Date.now()}`,
          source: "manual",
          source_sheet: null,
          position: draftsRef.current.length,
          table,
        });
        setDrafts((currentDrafts) => [
          ...currentDrafts,
          { ...localDraft, _local: true, _dirty: true },
        ].sort(compareDrafts));
        message.success("CSV rate card staged for this workbook");
        return;
      }

      const resp = await rateCardClient.saveRateCardImportDraft({
        jobId: job.job_id,
        table,
      }, "admin");
      if (!resp?.data?.draft_id) throw new Error("Manual draft rate card was not returned");
      const savedDraft = normalizeDraft(resp.data);
      setDrafts((currentDrafts) => [...currentDrafts, savedDraft].sort(compareDrafts));
      message.success("CSV rate card added to review");
    } catch (error) {
      const errorMessage = getErrorMessage(error, "Unable to add CSV rate card");
      setRequestError(errorMessage);
      throw new Error(errorMessage);
    } finally {
      setIsSavingManual(false);
    }
  };

  const submitImport = async () => {
    const currentDrafts = draftsRef.current;
    const validationErrors = currentDrafts
      .map((draft) => ({ draft, error: validateDraft(draft) }))
      .filter((item) => item.error);
    if (validationErrors.length) {
      validationErrors.forEach(({ draft, error }) => setDraftError(draft.draft_id, error));
      setRequestError("Fix validation errors in the draft rate cards before submitting.");
      return;
    }

    try {
      setIsSubmitting(true);
      setRequestError("");
      await Promise.all(
        currentDrafts
          .filter((draft) => draft._dirty)
          .map((draft) => persistDraft(draft)),
      );

      const resp = await rateCardClient.submitRateCardImport({ jobId: job.job_id }, "admin");
      const completedJob = resp?.data;
      if (!isImportJob(completedJob) || !["creating", "completed"].includes(completedJob.status)) {
        throw new Error("Final rate card submission was not completed");
      }
      if (!mountedRef.current) return;
      if (completedJob.status === "creating") {
        previousJobStatusRef.current = completedJob.status;
        setJob(completedJob);
        setPollVersion((value) => value + 1);
        return;
      }

      setJob(completedJob);
      if (completedJobRef.current !== completedJob.job_id) {
        completedJobRef.current = completedJob.job_id;
        message.success(completionMessage);
        onCompletedRef.current?.(completedJob);
      }
      if (resetOnCompleted) {
        setDrafts([]);
        setJob(null);
      }
    } catch (error) {
      if (mountedRef.current) setRequestError(getErrorMessage(error, "Unable to submit rate cards"));
    } finally {
      if (mountedRef.current) setIsSubmitting(false);
    }
  };

  const submitDirect = async () => {
    const currentDrafts = draftsRef.current;
    const validationErrors = currentDrafts
      .map((draft) => ({ draft, error: validateDraft(draft) }))
      .filter((item) => item.error);
    if (validationErrors.length) {
      validationErrors.forEach(({ draft, error }) => setDraftError(draft.draft_id, error));
      setRequestError("Fix validation errors in the CSV rate cards before creating the group.");
      return;
    }

    try {
      setIsSubmitting(true);
      setRequestError("");
      await validateStart?.();
      const resp = await createDirect(currentDrafts.map((draft) => serializeDraft(draft)));
      const createdGroup = resp?.data;
      if (!createdGroup?.group_id) throw new Error("Created rate card group was not returned");
      if (!mountedRef.current) return;

      setDrafts([]);
      message.success("Rate card created");
      onCompletedRef.current?.(createdGroup);
    } catch (error) {
      if (mountedRef.current) {
        setRequestError(error?.errorFields ? "" : getErrorMessage(error, "Unable to create rate card"));
      }
    } finally {
      if (mountedRef.current) setIsSubmitting(false);
    }
  };

  const setDraftError = (draftId, error) => {
    setDrafts((currentDrafts) => currentDrafts.map((draft) => (
      String(draft.draft_id) === String(draftId) ? { ...draft, _error: error } : draft
    )));
  };

  const isPolling = POLLABLE_STATUSES.includes(job?.status);
  const canSelectWorkbook = !job || ["failed", "cancelled"].includes(job.status);
  const isMutatingDrafts = isSavingManual
    || Object.values(savingDraftIds).some(Boolean)
    || Object.values(deletingDraftIds).some(Boolean);

  return (
    <div style={{ padding: 16, background: "#fafafa", border: "1px solid #f0f0f0", borderRadius: 8 }}>
      <Alert
        type="info"
        showIcon
        message={groupId
          ? "CSV is added to this rate card immediately. Workbooks still need review and submit."
          : "Create immediately from CSV only, or select an XLSX workbook to use review and submit."
        }
        description={description}
        style={{ marginBottom: 16 }}
      />

      {needsIncomingType && (
        <div style={{ marginBottom: 16, maxWidth: 280 }}>
          <Text style={{ display: "block", marginBottom: 8 }}>Rate card type</Text>
          <Select
            placeholder="Select freight or total"
            value={incomingCollectionType}
            onChange={setIncomingCollectionType}
            style={{ width: "100%" }}
            options={Object.values(RATE_CARD_COLLECTION_TYPE).map((type) => ({
              value: type,
              label: type.toUpperCase(),
            }))}
          />
          <Text type="secondary" style={{ fontSize: 12, display: "block", marginTop: 4 }}>
            Applies to new CSV and workbook rate cards added here.
          </Text>
        </div>
      )}

      {canSelectWorkbook && (
        <Space align="start" wrap>
          <Upload
            accept=".xlsx"
            beforeUpload={selectFile}
            fileList={fileList}
            maxCount={1}
            onRemove={() => {
              setFileList([]);
              return true;
            }}
          >
            <Button icon={<UploadOutlined />}>Select XLSX</Button>
          </Upload>
          <Button type="primary" onClick={startImport} loading={isStarting} disabled={fileList.length !== 1}>
            {submitLabel}
          </Button>
          <Text type="secondary">Maximum 10 MB</Text>
        </Space>
      )}

      {job && (
        <section style={{ marginTop: 20 }}>
          <Title level={5} style={{ marginBottom: 8 }}>Workbook Status</Title>
          <Space style={{ marginBottom: 8 }} wrap>
            <Tag color={getStatusColor(job.status)}>{STATUS_LABELS[job.status] || job.status}</Tag>
            <Text>{formatJobMessage(job)}</Text>
          </Space>
          <Progress
            percent={getProgress(job)}
            status={job.status === "failed" ? "exception" : job.status === "completed" ? "success" : "active"}
            size="small"
          />

          <Space style={{ marginTop: 12 }}>
            {job.status === "failed" && (
              <Button onClick={retryImport} loading={isRetrying}>Retry Import</Button>
            )}
            {CANCELLABLE_STATUSES.includes(job.status) && (
              <Button danger onClick={cancelImport} loading={isCancelling}>Cancel Import</Button>
            )}
          </Space>
        </section>
      )}

      {(!job || ["queued", "parsing", "reviewing"].includes(job.status)) && (
        <RateCardManualCsvForm onCreate={createManualDraft} saving={isSavingManual} needsIncomingType={needsIncomingType} />
      )}

      {(drafts.length > 0 || isLoadingDrafts) && (
        <section style={{ marginTop: 24 }}>
          <Space style={{ width: "100%", justifyContent: "space-between", marginBottom: 8 }}>
            <Title level={5} style={{ margin: 0 }}>Draft Rate Cards</Title>
            {isLoadingDrafts && <Text type="secondary">Loading completed cards...</Text>}
          </Space>
          <Collapse>
            {drafts.map((draft) => (
              <Collapse.Panel
                key={String(draft.draft_id)}
                header={(
                  <Space wrap>
                    <div>
                      <Text strong>{formatDraftTitle(draft, vendorServiceMap)}</Text>
                      {draft._editor?.name?.trim() && formatDraftTitle(draft, vendorServiceMap) !== formatDraftIdentity(draft, vendorServiceMap) && (
                        <div>
                          <Text type="secondary" style={{ fontSize: 12 }}>
                            {formatDraftIdentity(draft, vendorServiceMap)}
                          </Text>
                        </div>
                      )}
                    </div>
                    <Tag>{draft.source_sheet || "Manual CSV"}</Tag>
                    <Tag color={draft.source === "manual" ? "blue" : "purple"}>
                      {draft.source === "manual" ? "Manual" : "AI"}
                    </Tag>
                  </Space>
                )}
              >
                <RateCardDraftEditor
                  draft={draft}
                  vendorServiceMap={vendorServiceMap}
                  error={draft._error}
                  saving={savingDraftIds[String(draft.draft_id)]}
                  deleting={deletingDraftIds[String(draft.draft_id)]}
                  onChange={(editor) => changeDraft(draft.draft_id, editor)}
                  onSave={async () => {
                    try {
                      await persistDraft(draft);
                      message.success("Draft rate card saved");
                    } catch {
                      // The editor displays the validation or request error.
                    }
                  }}
                  onDelete={() => deleteDraft(draft.draft_id)}
                />
              </Collapse.Panel>
            ))}
          </Collapse>
        </section>
      )}

      {!groupId && !job && fileList.length === 0 && drafts.length > 0 && createDirect && (
        <Space style={{ width: "100%", justifyContent: "flex-end", marginTop: 20 }}>
          <Button
            type="primary"
            size="large"
            disabled={isMutatingDrafts}
            loading={isSubmitting}
            onClick={submitDirect}
          >
            Create Rate Card
          </Button>
        </Space>
      )}

      {!!job?.worksheets?.length && (
        <section style={{ marginTop: 24 }}>
          <Title level={5} style={{ marginBottom: 8 }}>Selected Worksheets</Title>
          <List
            bordered
            size="small"
            style={{ maxHeight: 320, overflowY: "auto" }}
            dataSource={[...job.worksheets].sort((left, right) => left.position - right.position)}
            renderItem={(worksheet) => (
              <List.Item style={{ alignItems: "flex-start" }}>
                <Space style={{ width: "100%", justifyContent: "space-between" }} wrap>
                  <Space>
                    <Text strong>{worksheet.sheet_name}</Text>
                    <Tag color={getWorksheetStatusColor(worksheet.status)}>
                      {WORKSHEET_STATUS_LABELS[worksheet.status] || worksheet.status}
                    </Tag>
                  </Space>
                  <Space>
                    {worksheet.status === "completed" && (
                      <Text type="secondary">
                        {worksheet.rate_card_count || 0} card{worksheet.rate_card_count === 1 ? "" : "s"}
                      </Text>
                    )}
                    {["failed", "error"].includes(worksheet.status) && (
                      <Text
                        type="danger"
                        style={{ maxWidth: 720, whiteSpace: "normal", overflowWrap: "anywhere" }}
                      >
                        {worksheet.error || "Worksheet could not be imported"}
                      </Text>
                    )}
                    {["analyzing", "error"].includes(worksheet.status) && (
                      <Button
                        size="small"
                        onClick={() => restartWorksheet(worksheet)}
                        loading={!!restartingWorksheetIds[String(worksheet.worksheet_id)]}
                      >
                        Restart
                      </Button>
                    )}
                  </Space>
                </Space>
              </List.Item>
            )}
          />
        </section>
      )}

      {job?.status === "reviewing" && (
        <Space style={{ width: "100%", justifyContent: "flex-end", marginTop: 20 }}>
          <Button
            type="primary"
            size="large"
            disabled={drafts.length === 0 || isMutatingDrafts}
            loading={isSubmitting}
            onClick={submitImport}
          >
            Submit Rate Card
          </Button>
        </Space>
      )}

      {job?.status === "completed" && (
        <Alert type="success" showIcon message={completionMessage} style={{ marginTop: 16 }} />
      )}
      {isPolling && !job?.worksheets?.length && (
        <Text type="secondary" style={{ display: "block", marginTop: 12 }}>
          Waiting for worksheet analysis to begin...
        </Text>
      )}
      {requestError && (
        <Alert
          type="error"
          showIcon
          message="Import request needs attention"
          description={(
            <div style={{ maxHeight: 180, overflowY: "auto", overflowWrap: "anywhere", whiteSpace: "normal" }}>
              <ul style={{ margin: 0, paddingLeft: 20 }}>
                {String(requestError).split(/\n+/).filter(Boolean).map((line, index) => (
                  <li key={`${index}-${line.slice(0, 40)}`}>{line}</li>
                ))}
              </ul>
            </div>
          )}
          style={{ marginTop: 16 }}
        />
      )}
    </div>
  );
}

function validateXlsx(file) {
  if (!file) return "Select an XLSX workbook";
  if (!file.name?.toLowerCase().endsWith(".xlsx")) return "Only .xlsx files are supported";
  if (!ALLOWED_XLSX_MIME_TYPES.includes(file.type || "")) return "The selected file is not a valid XLSX workbook";
  if (!file.size) return "The XLSX workbook is empty";
  if (file.size > MAX_FILE_SIZE) return "The XLSX workbook must be 10 MB or smaller";
  return "";
}

function isImportJob(job) {
  return !!job?.job_id && IMPORT_STATUSES.includes(job.status);
}

function isMutableImportJob(job) {
  return !!job?.job_id && ["queued", "parsing", "reviewing"].includes(job.status);
}

function getProgress(job) {
  const progress = Number(job?.progress);
  if (Number.isFinite(progress)) {
    const normalized = progress > 0 && progress <= 1 ? progress * 100 : progress;
    return Math.max(0, Math.min(100, Math.round(normalized)));
  }
  return STATUS_PROGRESS[job?.status] || 0;
}

function formatJobMessage(job) {
  const detail = job?.status === "failed"
    ? (job?.error || job?.message)
    : (job?.message || job?.error);
  if (typeof detail === "string" && detail.trim()) return detail;
  return STATUS_LABELS[job?.status] || "Import status unavailable";
}

function getCompletedWorksheetSignature(worksheets = []) {
  return worksheets
    .filter((worksheet) => worksheet.status === "completed")
    .map((worksheet) => `${worksheet.worksheet_id}:${worksheet.status}:${worksheet.rate_card_count || 0}`)
    .sort()
    .join("|");
}

function getExpectedAiDraftCount(worksheets = []) {
  return worksheets
    .filter((worksheet) => worksheet.status === "completed")
    .reduce((total, worksheet) => total + Number(worksheet.rate_card_count || 0), 0);
}

function compareDrafts(left, right) {
  return (left.position ?? Number.MAX_SAFE_INTEGER) - (right.position ?? Number.MAX_SAFE_INTEGER);
}

function getStatusColor(status) {
  if (status === "completed") return "success";
  if (status === "failed") return "error";
  if (status === "reviewing") return "blue";
  if (status === "cancelled") return "default";
  return "processing";
}

function getWorksheetStatusColor(status) {
  if (status === "completed") return "success";
  if (["failed", "error"].includes(status)) return "error";
  return status === "queued" ? "default" : "processing";
}

function getErrorMessage(error, fallback) {
  return error?.message || fallback;
}

