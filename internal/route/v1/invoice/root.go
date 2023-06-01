package invoice

import (
	"fmt"
	"net/http"
	"shipme-invoice/internal/model"
	"shipme-invoice/internal/svc/invoicesvc"

	"github.com/gin-gonic/gin"
)

func HandleInvoiceGeneration(c *gin.Context) {
	var (
		req model.HandleInvoiceGenerationReq
		err error
	)

	// TODO verify is authed

	// Parse request
	err = c.BindJSON(&req)
	if err != nil {
		fmt.Println(err)
		c.AbortWithStatusJSON(http.StatusBadRequest, gin.H{"error": "Invalid request"}) // 400
		return
	}

	// handle invoice generation
	zipFilePath, err := invoicesvc.GenerateExcelInvoiceZipFromModelInvoiceMap(req.InvoiceMap, req.CustomerMap, req.FuelSurchargeList)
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
