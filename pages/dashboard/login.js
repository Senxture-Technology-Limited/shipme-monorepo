import LoginForm from "../../components/form/LoginForm";
import PageHead from "../../components/layout/PageHead";

function Login() {
    return (
        <>
            <PageHead headTitle={"Shipme HK | Dashboard"} />
            <div className="authincation section-padding">
                <div className="container h-100">
                    <div className="row justify-content-center h-100 align-items-center">
                        <div className="col-xl-5 col-md-6">
                            <div className="mini-logo text-center my-4">
                                <a href="/">
                                    <img src="/images/logoh.png" alt="" />
                                </a>
                                <h4 className="card-title mt-5">
                                    Shipme Dashboard | Login
                                </h4>
                            </div>
                            <div className="auth-form card">
                                <div className="card-body">
                                    <LoginForm
                                      defaultReturnUrl="/dashboard"
                                      defaultLoginUrl="/dashboard/login"
                                      userType="user"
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
export default Login;
