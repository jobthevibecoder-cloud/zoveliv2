"use client";
import {useState} from "react";
export function NearbyDiscoveryButton({active}:{active:boolean}){
 const [status,setStatus]=useState("");
 function findNearby(){
  if(!navigator.geolocation){setStatus("Location access is not available in this browser.");return;}
  setStatus("Finding your location…");
  navigator.geolocation.getCurrentPosition(position=>{
   const params=new URLSearchParams(window.location.search);
   params.set("lat",position.coords.latitude.toFixed(3));
   params.set("lng",position.coords.longitude.toFixed(3));
   window.location.href="/?"+params.toString()+"#discover";
  },error=>{
   setStatus(error.code===1?"Location permission was denied. You can still search by city.":error.code===3?"Location request timed out. Try again or search by city.":"We could not determine your location. Try again or search by city.");
  },{enableHighAccuracy:false,timeout:10000,maximumAge:300000});
 }
 return <div className="nearby-control">
  <button className="button button-outline nearby-button" type="button" onClick={findNearby}>{active?"Refresh nearby places":"Near me"} <span aria-hidden="true">◎</span></button>
  {status?<span className="muted nearby-status" role="status">{status}</span>:null}
 </div>;
}
