
import { useState } from "react";
import * as Yup from "yup";
import { ErrorMessage, Field, Form, Formik } from "formik";
import Loader from "../elements/Loader";

const validationSchema = Yup.object().shape({
  reviewResult: Yup.string().nullable().required("Review result is required"),
  reviewReason: Yup.string().nullable(),
  priceAmt: Yup.number().nullable().min(0),
  priceCcy: Yup.string().nullable(),
});

function AdminShipmentOrderReviewForm({ order, onSubmitReview }) {
  const [isReviewSubmitting, setIsReviewSubmitting] = useState(false)

  const initialValues = {
    reviewResult: order.review_result,
    reviewReason: order.review_reason,
    priceAmt: order.price_amt,
  };

  return (
    <>
      <Formik
        initialValues={initialValues}
        validationSchema={validationSchema}
        onSubmit={async (fields) => {
          setIsReviewSubmitting(true)
          onSubmitReview(order, fields).then(resp => {
            setIsReviewSubmitting(false)
          })
        }}
      >
        {({ errors, status, touched, values }) => (
          <Form>
            <div className="row">
              <div className="col-xxl-4 col-xl-4 col-lg-4 mb-3">
                <label className="form-label">Review Result</label>
                <Field
                  name="reviewResult"
                  as="select"
                  className={
                    "form-control" +
                    (errors.reviewResult && touched.reviewResult
                      ? " is-invalid"
                      : "")
                  }
                >
                  <option value="">-- SELECT --</option>
                  <option value="approved">Approved</option>
                  <option value="rejected">Rejected</option>
                </Field>
                <ErrorMessage
                  name="reviewResult"
                  component="div"
                  className="invalid-feedback"
                />
              </div>

              <div className="col-xxl-8 col-xl-8 col-lg-8 mb-3">
                <label className="form-label">Review Reason</label>
                <Field
                  name="reviewReason"
                  type="text"
                  className={
                    "form-control" +
                    (errors.reviewReason && touched.reviewReason
                      ? " is-invalid"
                      : "")
                  }
                />
                <ErrorMessage
                  name="reviewReason"
                  component="div"
                  className="invalid-feedback"
                />
              </div>

              <div className="col-xxl-4 col-xl-4 col-lg-4 mb-3">
                <label className="form-label">Price Amount ({order.quotation_ccy})</label>
                <Field
                  name="priceAmt"
                  type="number"
                  className={
                    "form-control" +
                    (errors.priceAmt && touched.priceAmt
                      ? " is-invalid"
                      : "")
                  }
                />
                <ErrorMessage
                  name="priceAmt"
                  component="div"
                  className="invalid-feedback"
                />
              </div>
            
            {/* 
              // TODO TBC
              <div className="col-xxl-4 col-xl-4 col-lg-4 mb-3">
                <label className="form-label">Price Currency</label>
                <Field
                  name="priceCcy"
                  type="text"
                  list="currency"
                  className={
                    "form-control" +
                    (errors.priceCcy && touched.priceCcy
                      ? " is-invalid"
                      : "")
                  }
                />
                <datalist id="currency">
                  <option value="HKD">HKD</option>
                  <option value="USD">USD</option>
                </datalist>
                <ErrorMessage
                  name="priceCcy"
                  component="div"
                  className="invalid-feedback"
                />
              </div> */}
            </div>

            {
              isReviewSubmitting ? <Loader /> :
                <button
                  type="submit"
                  className="btn btn-primary mr-2"
                  disabled={isReviewSubmitting}
                >
                  Submit Result
                </button>
            }
          </Form>
        )}
      </Formik>
    </>
  );
}
export default AdminShipmentOrderReviewForm;
