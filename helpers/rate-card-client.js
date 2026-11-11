
const { strapiClient } = require("./strapi-client")

function normalizeId(value) {
  return typeof value === 'string' ? value.trim() : value;
}

module.exports = {
  async listAssignedRateCardCollectionByCustomer(customerAcctNo, userType) {
    return strapiClient.post(`/rate-card-collection/all/assigned`, { query: { source_type: 'customer', source_id: normalizeId(customerAcctNo) } }, userType);
  },
  async listAllRateCardCollection(userType) {
    return strapiClient.post(`/rate-card-collection/all`, {}, userType);
  },
  async listAssignableRateCardGroups(userType) {
    return strapiClient.post(`/rate-card-collection/groups/assignable`, {}, userType);
  },
  async listRateCardCollection(query, page, size, userType) {
    return strapiClient.post(`/rate-card-collection/list`, { query: query, pagination: { page, size } }, userType);
  },
  async mergeRateCardCollection({ name, isPublic, collectionIds, collectionNames }, userType) {
    return strapiClient.post(`/rate-card-collection/merge`, {
      name: name,
      public: isPublic,
      collection_ids: collectionIds,
      collection_names: collectionNames,
    }, userType);
  },
  async updateRateCardGroup({ groupId, name, isPublic, currency }, userType) {
    return strapiClient.post(`/rate-card-collection/update-group`, {
      group_id: groupId,
      name: name,
      public: isPublic,
      ...(currency != null ? { currency: currency } : {}),
    }, userType);
  },
  async updateRateCardCollection({ collectionId, name, collectionType }, userType) {
    return strapiClient.post(`/rate-card-collection/update-collection`, {
      collection_id: collectionId,
      name: name,
      ...(collectionType ? { collection_type: collectionType } : {}),
    }, userType);
  },
  async deleteRateCardGroups({ groupIds }, userType) {
    return strapiClient.post(`/rate-card-collection/delete-groups`, {
      group_ids: groupIds,
    }, userType, { inlineError: true });
  },
  async deleteRateCardCollection({ collectionId }, userType) {
    return strapiClient.post(`/rate-card-collection/delete-collection`, {
      collection_id: collectionId,
    }, userType, { inlineError: true });
  },
  async addRateCardCollection({ groupId, table, collectionType }, userType) {
    return strapiClient.post(`/rate-card-collection/add-collection`, {
      group_id: groupId,
      table: table,
      collection_type: collectionType,
    }, userType, { inlineError: true });
  },
  async createRateCardGroupFromCsv({ name, isPublic, collectionType, tables, linkCollectionIds }, userType) {
    return strapiClient.post(`/rate-card-collection/create-group-from-csv`, {
      name: name,
      public: isPublic,
      ...(collectionType ? { collection_type: collectionType } : {}),
      tables: tables,
      link_collection_ids: linkCollectionIds || [],
    }, userType, { inlineError: true });
  },
  async listLinkableRateCardCollections({ groupId }, userType) {
    return strapiClient.post(`/rate-card-collection/list-linkable`, {
      group_id: groupId,
    }, userType);
  },
  async linkRateCardCollections({ groupId, collectionIds }, userType) {
    return strapiClient.post(`/rate-card-collection/link`, {
      group_id: groupId,
      collection_ids: collectionIds,
    }, userType, { inlineError: true });
  },
  async unlinkRateCardCollection({ groupId, collectionId }, userType) {
    return strapiClient.post(`/rate-card-collection/unlink`, {
      group_id: groupId,
      collection_id: collectionId,
    }, userType, { inlineError: true });
  },
  async copyRateCardGroup({ groupId, name }, userType) {
    return strapiClient.post(`/rate-card-collection/copy-group`, {
      group_id: groupId,
      ...(name != null ? { name } : {}),
    }, userType, { inlineError: true });
  },
  async replaceRateCardGroup({ fromGroupId, toGroupId, dryRun }, userType) {
    return strapiClient.post(`/rate-card-collection/replace-group`, {
      from_group_id: fromGroupId,
      to_group_id: toGroupId,
      dry_run: dryRun === true,
    }, userType, { inlineError: true });
  },
  async startRateCardImport({ groupId, uploadFileId, name, isPublic, collectionType }, userType) {
    return strapiClient.post(`/rate-card-import/start`, {
      group_id: groupId,
      upload_file_id: uploadFileId,
      name: name,
      public: isPublic,
      collection_type: collectionType,
    }, userType);
  },
  async getRateCardImportStatus({ jobId }, userType) {
    return strapiClient.post(`/rate-card-import/status`, {
      job_id: jobId,
    }, userType);
  },
  async listRateCardImportDrafts({ jobId }, userType) {
    return strapiClient.post(`/rate-card-import/draft/list`, {
      job_id: jobId,
    }, userType);
  },
  async saveRateCardImportDraft({ jobId, draftId, table }, userType) {
    return strapiClient.post(`/rate-card-import/draft/save`, {
      job_id: jobId,
      ...(draftId != null ? { draft_id: draftId } : {}),
      table: table,
    }, userType);
  },
  async deleteRateCardImportDraft({ jobId, draftId }, userType) {
    return strapiClient.post(`/rate-card-import/draft/delete`, {
      job_id: jobId,
      draft_id: draftId,
    }, userType);
  },
  async submitRateCardImport({ jobId }, userType) {
    return strapiClient.post(`/rate-card-import/submit`, {
      job_id: jobId,
    }, userType, { inlineError: true });
  },
  async retryRateCardImport({ jobId }, userType) {
    return strapiClient.post(`/rate-card-import/retry`, {
      job_id: jobId,
    }, userType);
  },
  async restartRateCardImportWorksheet({ jobId, worksheetId }, userType) {
    return strapiClient.post(`/rate-card-import/worksheet/restart`, {
      job_id: jobId,
      worksheet_id: worksheetId,
    }, userType);
  },
  async cancelRateCardImport({ jobId }, userType) {
    return strapiClient.post(`/rate-card-import/cancel`, {
      job_id: jobId,
    }, userType);
  },
  async listAllRateCardByCollectionId(collectionId, userType) {
    return strapiClient.post(`/rate-card/all`, { query: { collection_id: collectionId } }, userType)
  },
  async assignRateCardToCustomer({customerAcctNo, groupId, userType}) {
    return strapiClient.post(`/rate-card-collection/assign`, {
      source_type: 'customer',
      source_id: normalizeId(customerAcctNo),
      group_id: normalizeId(groupId),
    }, userType);
  },
  async unassignRateCardGroup({customerAcctNo, groupId}, userType) {
    return strapiClient.post(`/rate-card-collection/unassign`, {
      source_type: 'customer',
      source_id: normalizeId(customerAcctNo),
      group_id: normalizeId(groupId),
    }, userType);
  },
}