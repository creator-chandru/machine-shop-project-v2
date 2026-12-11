import React from "react";
import { useParams, useNavigate } from "react-router-dom";
import Header from "../components/Header";

const QCSupervisor = () => {
  const { shopId } = useParams();
  const navigate = useNavigate();

  return (
    <div className="min-h-screen w-full bg-[#2d2d2d] flex flex-col font-sans text-white">
      <Header />

      <div className="flex-1 flex flex-col items-center px-6 py-12">
        <div className="mb-10 text-center">
          <h2 className="text-2xl md:text-3xl font-black tracking-[0.2em] uppercase mb-3">
            QC Supervisor Dashboard — Machine Shop {shopId}
          </h2>
          <div className="w-20 h-1.5 bg-gradient-to-r from-orange-600 via-[#ff9100] to-orange-600 mx-auto rounded-full"></div>
        </div>

        {/* Add your QC Supervisor cards / forms / tables here */}
        <div className="w-full max-w-[1200px] bg-[#383838] border border-[#4a4a4a] rounded-2xl p-8 text-center">
          <p className="text-gray-300 font-medium">
            Welcome to Machine Shop-{shopId} QC Supervisor Portal.
          </p>
          <button
            onClick={() => navigate("/machine-shops")}
            className="mt-6 px-6 py-3 bg-[#ff9100] hover:bg-orange-600 text-white font-bold rounded-xl uppercase tracking-wider transition-all"
          >
            Back to Machine Shops
          </button>
        </div>
      </div>
    </div>
  );
};

export default QCSupervisor;