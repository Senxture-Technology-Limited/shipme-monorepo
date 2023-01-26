import Head from "next/head";
function PageHead({ headTitle }) {
    return (
        <>
            <Head>
                <title>
                    {headTitle ? headTitle : "Shipme HK"}
                </title>
                <link rel="icon" href="/images/logo-white.png" />
            </Head>
        </>
    );
}
export default PageHead;
