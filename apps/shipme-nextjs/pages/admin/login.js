import getConfig from "next/config";
import LoginForm from "../../components/form/LoginForm";
import PageHead from "../../components/layout/PageHead";

export default function Login() {
  const { publicRuntimeConfig } = getConfig();
  const { env } = publicRuntimeConfig;

  return (
    <>
      <PageHead headTitle={"Shipme HK | Admin Panel"} />
      <div className="authincation section-padding dark" style={{
        width: "100vw",
        height: "100vh",
        background: "rgb(24, 24, 38)",
        color: "white",
      }}>
        <div className="container h-100">
          <div className="row justify-content-center h-100 align-items-center">
            <div className="col-xl-5 col-md-6">
              <div className="mini-logo text-center my-4">
                <a href="/">
                  <img src={`/images/${env}/logo-full-white.png`} alt="" />
                </a>
                <h4 className="card-title mt-5">
                  Shipme Admin | Login
                </h4>
              </div>
              <div className="auth-form card">
                <div className="card-body">
                  <LoginForm
                    defaultReturnUrl="/admin"
                    defaultLoginUrl="/admin/login"
                    userType="admin"
                  />
                  {/* <p className="mt-3 mb-0">
                                        Don't have an account?
                                        <a className="text-primary" href="/signup">Sign up</a>
                                    </p> */}
                </div>
              </div>
              <div className="privacy-link">
                {/* <a href="#">
                                    Have an issue with 2-factor
                                    authentication?
                                </a>
                                <br />
                                <a href="#">Privacy Policy</a> */}
              </div>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
