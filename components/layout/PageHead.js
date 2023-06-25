import Head from "next/head";
import getConfig from "next/config";

function PageHead({ headTitle }) {
  const { publicRuntimeConfig } = getConfig();
  const { env } = publicRuntimeConfig;

  return (
    <>
      <Head>
        <title>
          {headTitle ? headTitle : "Shipme HK"}
        </title>
        <link rel="icon" href={`/images/${env}/logo-white.png`} />
      </Head>
    </>
  );
}
export default PageHead;
