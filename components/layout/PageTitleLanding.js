function PageTitle({ pageTitle, pageTitleSub, segments }) {
    return (
        <>
            <div className="page-title">
                <div className="container">
                    <div className="row align-items-center justify-content-between">
                        <div className="col-6">
                            <div className="page-title-content">
                                <h3>{pageTitle}</h3>
                                <p className="mb-2">{pageTitleSub}</p>
                            </div>
                        </div>
                        <div className="col-auto">
                            <div className="breadcrumbs">
                              {
                                segments ? segments.map((segment, i) => {
                                  return <span key={`page-segment-${i}`}>
                                      <a href={segment.link || "#"}>{segment.name}</a>
                                      {i < segments.length - 1 ? <span><i className="ri-arrow-right-s-line"></i></span> : null}
                                    </span>
                                }) : null
                              }
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </>
    );
}
export default PageTitle;
