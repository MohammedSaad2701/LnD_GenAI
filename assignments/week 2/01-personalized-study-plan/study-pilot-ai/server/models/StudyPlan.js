import mongoose from "mongoose";
export const maxPlanLength = 50_000;
const taskSchema = new mongoose.Schema({
  title:{type:String,required:true,trim:true,maxlength:500},
  completed:{type:Boolean,default:false}
});
const schema = new mongoose.Schema({
  owner: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, immutable: true, index: true },
  goalId:{type:mongoose.Schema.Types.ObjectId,ref:"StudyGoal",required:true},
  title:{type:String,required:true,trim:true,maxlength:120},
  generatedPlan:{type:String,default:"",maxlength:maxPlanLength},
  source:{type:String,enum:["manual","ai"],default:"manual"},
  tasks:[taskSchema],
  confirmationKey: { type: String, select: false },
}, {
  timestamps: true,
  toJSON: {
    transform(_doc, fields) {
      delete fields.confirmationKey;
    },
  },
});
schema.index(
  { owner: 1, confirmationKey: 1 },
  { unique: true, partialFilterExpression: { confirmationKey: { $exists: true } } },
);
export default mongoose.model("StudyPlan",schema);

