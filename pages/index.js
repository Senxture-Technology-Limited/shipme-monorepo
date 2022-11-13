import { connect } from "react-redux";
import DoughnutChart from "../components/chart/DoughnutChart";
import BarChart from "../components/chart/LineChart";
import RecentActivity from "../components/elements/RecentActivity";
import RecentBid from "../components/elements/RecentBid";
import TopCreators from "../components/elements/TopCreators";
import TrendingBids from "../components/elements/TrendingBids";
import LayoutAdmin from "../components/layout/LayoutAdmin";

function Home({ lineData, doughnutData }) {
    return (
        <>
            <LayoutAdmin
                headTitle="Shipme HK"
                // pageTitle="Dashboard"
                pageTitleSub={"Admin Panel"}
                pageClass={"admin"}
                parent={"Home"}
                child={"Dashboard"}
            >
                <div className="row">
                </div>
            </LayoutAdmin>
        </>
    );
}

const mapStateToProps = (state) => ({
    lineData: state.LineChart.expenses,
    doughnutData: state.DoughnutChart.statistics,
});
export default connect(mapStateToProps, {})(Home);
