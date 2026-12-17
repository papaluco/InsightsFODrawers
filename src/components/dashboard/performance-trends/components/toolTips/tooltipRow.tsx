const TooltipRow = ({
  label,
  value,
  subValue,
}: {
  label: string;
  value: React.ReactNode;
  subValue?: React.ReactNode;
}) => (
  <div className="flex justify-between items-start gap-4">
     <span className="text-gray-500 tracking-wide shrink-0">{label}</span>
    {/*
    <span className=" items-end">
      <span className="text-sm font-semibold tabular-nums">{value}</span>
      {subValue?<span className="text-xs text-gray-400">{subValue}</span>:null}
    </span> 
    */}

   
     <span className="flex flex-col items-end">
      <span className="text-sm font-semibold tabular-nums">{value}</span>

      {subValue ? (
        <span className="text-xs text-gray-400 tabular-nums">{subValue}</span>
      ) : null}
    </span> 
 
  </div>
);

export default TooltipRow;
