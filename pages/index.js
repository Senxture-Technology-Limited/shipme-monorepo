import { connect } from "react-redux";
import React from "react";
import "react-modal-video/css/modal-video.css";


function Home({ lineData, doughnutData }) {
  return (<></>);
}

const mapStateToProps = (state) => ({
    lineData: state.LineChart.expenses,
    doughnutData: state.DoughnutChart.statistics,
});
export default connect(mapStateToProps, {})(Home);
