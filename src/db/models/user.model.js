const mongoose = require("mongoose")
const bcrypt = require("bcryptjs")


const UserSchema = new mongoose.Schema({
    name:{  
        type:String,
        required:[true,"name is required"],
        trim:true
    },
    email:{     
        type:String,
        required:[true,"email is required"],
        trim:true,
        unique:[true,"email already exists"],
        match:[/^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/,"invalid email"]
    },    
    password:{
        type:String,
        required:[true,"password is required"],
        trim:true,
        minlength:[8,"password must be atleast 8 characters long"],
        match:[
            /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^a-zA-Z0-9]).+$/,
            "password must contain at least one uppercase letter, one lowercase letter, one number, and one special character"
        ],
        select:false,// password not fetch from database

    },
    systemUser:{
        type: Boolean,
        default: false,
        immutable: true,
        select: false
    }

}, {timestamps:true}  )
 
UserSchema.pre("save", async function () {
    if (!this.isModified("password")) return;
    this.password = await bcrypt.hash(this.password, 10);
});

UserSchema.methods.comparePassword = async function(password){
    return await bcrypt.compare(password,this.password);
}     
const userModel = mongoose.model("User",UserSchema)
module.exports = userModel;    
