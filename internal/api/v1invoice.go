package api

import (
	"shipme-go/internal/model"
	"shipme-go/internal/svc/invoicesvc"

	"github.com/gin-gonic/gin"
)

func (api *API) HandleV1PostInvoiceGenerate(c *gin.Context) {
	var (
		req model.InvoiceGenerationReq
		err error
	)

	// Parse request
	err = c.BindJSON(&req)
	if err != nil {
		api.ReturnError(c, model.RespCodeInvalidReq)
		return
	}

	// handle invoice generation
	zipFilePath, err := invoicesvc.GenerateExcelInvoiceZipFromModelInvoiceMap(c, api.strapiDB, api.goDB, req)
	if err != nil {
		panic(err)
	}
	defer invoicesvc.RemoveGeneratedZip(zipFilePath)

	// Set the appropriate headers for the response
	c.Header("Content-Type", "application/zip")
	c.Header("Content-Disposition", "attachment; filename=invoices.zip")
	c.Header("Content-Transfer-Encoding", "binary")

	// Write the zip file to the response
	c.File(zipFilePath)
}
