import Head from "next/head";
import getConfig from "next/config";
import { isTestnetEnv, removeShipmeWording } from "../../utils/runtime";

function PageHead({ headTitle }) {
  const { publicRuntimeConfig } = getConfig();
  const { env } = publicRuntimeConfig;
  const hideBranding = isTestnetEnv(env);
  const defaultTitle = hideBranding ? "Dashboard" : "Shipme HK";
  const title = hideBranding ? removeShipmeWording(headTitle) : headTitle;
  const faviconHref = hideBranding ? "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg'/%3E" : `/images/${env}/logo.png`;

  return (
    <>
      <Head>
        <title>
          {title ? title : defaultTitle}
        </title>
        <link rel="icon" href={faviconHref} />
      </Head>
    </>
  );
}
export default PageHead;
