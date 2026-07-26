import getConfig from "next/config";
import { isTestnetEnv, removeShipmeWording } from "../../utils/runtime";

function PageTitle({ pageTitle, pageTitleSub, segments }) {
    const { publicRuntimeConfig } = getConfig();
    const { env } = publicRuntimeConfig;
    const displayPageTitleSub = isTestnetEnv(env) ? removeShipmeWording(pageTitleSub) : pageTitleSub;

    return (
        <>
            <div className="page-title">
                <div className="container">
                    <div className="row align-items-center justify-content-between">
                        <div className="col-6">
                            <div className="page-title-content">
                                <h3>{pageTitle}</h3>
                                <p className="mb-2">{displayPageTitleSub}</p>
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
